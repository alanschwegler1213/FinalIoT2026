// Carga 10 días de lecturas simuladas ("de prueba de uso") para practicar con la web.
// Uso (desde web/):  node scripts/datos-demo.mjs --dry   -> solo muestra un resumen por día
//                    node scripts/datos-demo.mjs         -> borra las lecturas de planta-1 del rango y las carga
// Termina en el último múltiplo de 15 min anterior a "ahora". Los riegos están en EVENTOS (UTC).
import { readFileSync } from "node:fs";

const SECO = 3115, MOJADO = 1480; // misma calibración que web/lib/humedad.ts
const DISPOSITIVO = "planta-1";
const DIAS = 10;
const EVENTOS = [ // [instante UTC, humedad a la que sube]
  ["2026-11-20T21:30:00Z", 90], // se pasó de largo: estuvo en "le toca agua" varias horas
  ["2026-11-23T12:00:00Z", 97], // riego abundante: "recién regada"
  ["2026-11-26T22:00:00Z", 88],
];

// Generador pseudoaleatorio con semilla fija: siempre los mismos datos.
let s = 20261128;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) - 0.5;

const fin = Math.floor(Date.now() / 900_000) * 900_000;
const ini = fin - DIAS * 86_400_000;
const riegos = EVENTOS.map(([t, pct]) => [Date.parse(t), pct]);

const filas = [];
let pct = 55;
for (let t = ini; t <= fin; t += 900_000) {
  const r = riegos.find(([ti]) => t >= ti && t < ti + 900_000);
  if (r) pct += (r[1] - pct) * 0.55; // el agua entra en dos lecturas
  const prev = riegos.find(([ti]) => t >= ti + 900_000 && t < ti + 1_800_000);
  if (prev) pct = prev[1];
  const horaLocal = (new Date(t).getUTCHours() + 24 - 3) % 24;
  const secado = horaLocal >= 10 && horaLocal < 20 ? 1.05 : 0.6; // % por hora: más rápido de día
  pct -= (secado + Math.max(0, pct - 80) * 0.12) * 0.25 + rnd() * 0.15;
  pct = Math.min(100, Math.max(2, pct));
  const crudo = Math.round(SECO - (pct / 100) * (SECO - MOJADO) + rnd() * 10);
  filas.push({ dispositivo: DISPOSITIVO, crudo, medido_en: new Date(t).toISOString() });
}

const porDia = {};
for (const f of filas) {
  const p = Math.round(((SECO - f.crudo) / (SECO - MOJADO)) * 100);
  const d = f.medido_en.slice(0, 10);
  (porDia[d] ??= []).push(p);
}
for (const [d, v] of Object.entries(porDia)) console.log(d, "min", Math.min(...v), "max", Math.max(...v), "últ", v.at(-1));
console.log(filas.length, "lecturas, de", filas[0].medido_en, "a", filas.at(-1).medido_en);
if (process.argv.includes("--dry")) process.exit(0);

const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" };
const base = `${env.SUPABASE_URL}/rest/v1/lecturas`;
const del = await fetch(`${base}?dispositivo=eq.${DISPOSITIVO}&medido_en=gte.${encodeURIComponent(filas[0].medido_en)}`, { method: "DELETE", headers: h });
console.log("borrado previo:", del.status);
for (let i = 0; i < filas.length; i += 500) {
  const r = await fetch(base, { method: "POST", headers: { ...h, Prefer: "return=minimal" }, body: JSON.stringify(filas.slice(i, i + 500)) });
  console.log("lote", i / 500, r.status, r.ok ? "" : await r.text());
}
