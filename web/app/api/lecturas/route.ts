import { timingSafeEqual } from "node:crypto";
import { supabase } from "@/lib/supabase";
import { calcularEstado } from "@/lib/estado";
import { avisar } from "@/lib/telegram";
import { porcentaje, UMBRAL_REGAR } from "@/lib/humedad";

const MAX_LOTE = 50;
const SIETE_DIAS = 7 * 24 * 3600;

function tokenValido(req: Request) {
  const esperado = Buffer.from(`Bearer ${process.env.DEVICE_TOKEN ?? ""}`);
  const recibido = Buffer.from(req.headers.get("authorization") ?? "");
  return (
    process.env.DEVICE_TOKEN !== undefined &&
    esperado.length === recibido.length &&
    timingSafeEqual(esperado, recibido)
  );
}

type Fila = { crudo: number; medido_en: string };

/** Avisa por Telegram si la tierra pasó a "le toca agua" o si se detectó un riego. */
async function avisarCambios(previa: Fila | null, filas: Fila[]) {
  let ant = previa;
  const nuevas = filas.filter((f) => !previa || f.medido_en > previa.medido_en).sort((a, b) => a.medido_en.localeCompare(b.medido_en));
  let regar: number | null = null;
  let riego: [number, number] | null = null;
  for (const f of nuevas) {
    if (ant) {
      const a = porcentaje(ant.crudo), d = porcentaje(f.crudo);
      if (a >= UMBRAL_REGAR && d < UMBRAL_REGAR) regar = d;
      if (d - a >= 15) riego = [a, d];
    }
    ant = f;
  }
  if (riego) await avisar(`💧 Riego detectado: la humedad subió de ${riego[0]} % a ${riego[1]} %.
https://monitor-albahaca.vercel.app`);
  else if (regar !== null) await avisar(`🌿 Le toca agua: la humedad bajó a ${regar} %. Regá hoy.
https://monitor-albahaca.vercel.app`);
}

export async function POST(req: Request) {
  if (!tokenValido(req)) return Response.json({ error: "token" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const lecturas: unknown = body?.lecturas;
  const dispositivo: unknown = body?.dispositivo;
  if (
    typeof dispositivo !== "string" || !dispositivo || dispositivo.length > 50 ||
    !Array.isArray(lecturas) || lecturas.length === 0 || lecturas.length > MAX_LOTE
  ) {
    return Response.json({ error: "formato" }, { status: 400 });
  }

  const ahora = Date.now() / 1000 + 300; // 5 min de tolerancia por desfase de reloj de la placa
  const filas = [];
  for (const l of lecturas) {
    const { crudo, medido_en } = l ?? {};
    if (
      !Number.isInteger(crudo) || crudo < 0 || crudo > 4095 ||
      !Number.isInteger(medido_en) || medido_en > ahora || medido_en < ahora - SIETE_DIAS
    ) {
      return Response.json({ error: "lectura invalida" }, { status: 400 });
    }
    filas.push({ dispositivo, crudo, medido_en: new Date(medido_en * 1000).toISOString() });
  }

  // Última lectura guardada antes de este lote, para detectar cambios y avisar una sola vez.
  const { data: previa } = await supabase
    .from("lecturas").select("crudo,medido_en").eq("dispositivo", dispositivo)
    .order("medido_en", { ascending: false }).limit(1).maybeSingle();

  // Los duplicados (mismo dispositivo y hora) se ignoran: la placa reintenta lotes.
  const { error } = await supabase
    .from("lecturas")
    .upsert(filas, { onConflict: "dispositivo,medido_en", ignoreDuplicates: true });
  if (error) {
    console.error(error);
    return Response.json({ error: "servidor" }, { status: 500 });
  }
  await avisarCambios(previa, filas);

  // La placa muestra estos textos en la OLED; si el cálculo falla, las lecturas ya están guardadas.
  const pantalla = await calcularEstado()
    .then((e) => ("pantalla" in e ? e.pantalla : null))
    .catch(() => null);
  return Response.json({ guardadas: filas.length, pantalla }, { status: 201 });
}

export async function GET(req: Request) {
  const horas = Math.min(Number(new URL(req.url).searchParams.get("horas")) || 24, 720);
  const desde = new Date(Date.now() - horas * 3600_000).toISOString();
  const { data, error } = await supabase
    .from("lecturas")
    .select("dispositivo,crudo,medido_en")
    .gte("medido_en", desde)
    .order("medido_en")
    .limit(5000);
  if (error) {
    console.error(error);
    return Response.json({ error: "servidor" }, { status: 500 });
  }
  return Response.json(data);
}
