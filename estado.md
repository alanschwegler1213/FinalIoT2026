# Estado del proyecto

Última actualización: 2026-11-30 (avisos de Telegram pasados a n8n, envío inmediato por salto de humedad; plan: dejar «Le toca agua» el lunes o martes a la mañana)

## Hecho
- Repo `alanschwegler1213/FinalIoT2026` vinculado a esta carpeta; `main` tiene backend, web, firmware y docs.
- Supabase `planta-monitor` (São Paulo). Tabla `lecturas` con RLS, índice único (dispositivo, medido_en), política de lectura anon y Realtime (migraciones 001 y 002).
- Backend en `web/`: `POST /api/lecturas` (token Bearer, validación, duplicados ignorados, 5 min de tolerancia de reloj), `GET /api/lecturas?horas=`, `GET /api/estado`. Cálculo en `web/lib/estado.ts` y `web/lib/humedad.ts`.
- Web en `web/app/`: panel con planta 3D que se pone más verde o más mustia según el % (`Planta3D.tsx`), gráfico Recharts 6 h/24 h/7 d/30 d, riegos detectados, tabla de lecturas, Realtime, PWA instalable.
- **Avisos por Telegram con n8n** (herramienta de automatización de la consigna): `POST /api/lecturas` manda `{dispositivo, previa, lecturas}` al webhook de n8n Cloud (`alanschwegler2224.app.n8n.cloud`, ruta `planta-lecturas`, header `albahaca-token`). El workflow (Webhook → Código → Telegram) decide: «Le toca agua» al cruzar el 30 % hacia abajo y «Riego detectado» con un salto de 15 puntos o más, solo cuando hay cambio. Bot `@PlantaIncadeBot`; el token del bot vive en la credencial de n8n. Las variables de Telegram ya no existen en Vercel. La lógica usa SECO/MOJADO copiados dentro del nodo de código: si se recalibra, cambiarlos también ahí.
- **Desplegado en Vercel**: https://monitor-albahaca.vercel.app (proyecto `monitor-albahaca`). El push a `main` **no** despliega solo: hay que correr `npx vercel deploy --prod --yes` desde `web/`. Variables de producción: Supabase, `DEVICE_TOKEN`, `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_TOKEN`.
- Firmware `firmware/humedad_wifi/`: mediana de 9 muestras, buffer en RTC_NOINIT (200 lecturas), NTP, HTTPS, watchdog 120 s, botón BOOT que fuerza una lectura y el envío. `WiFi.setTxPower(WIFI_POWER_8_5dBm)` es necesario (antena de la SuperMini). `secrets.h` en la PC, fuera de git. Puerto COM6.
- **Sensor funcionando**: la causa de las fallas era el pin G, que no hacía contacto con la protoboard. Negro (G) y rojo (3.3) soldados directo a la placa; amarillo (AOUT) en la protoboard, fila del GPIO3. Calibración medida: aire 3115, agua hasta la línea 1480 (en `web/lib/humedad.ts` y en el firmware). El valor crudo son cuentas del ADC de 12 bits (0 a 4095).
- **Envío inmediato**: además de los 15 min, el firmware mide cada 5 s y si el valor se aleja 300 cuentas (~18 %) de la última lectura enviada, hace un ciclo y envía enseguida (`SALTO_CRUDO`, `SONDEO_MS`). La web ya se actualiza sola por Realtime.
- OLED: no se incorporó. El firmware la detecta por ACK I2C en 0x3C (SDA GPIO6, SCL GPIO10); sin pantalla no dibuja (antes reiniciaba la placa). El 2026-11-30 se probó y no respondió.
- **Datos de práctica**: la base tiene 10 días de lecturas de `planta-1` cargadas con `web/scripts/datos-demo.mjs` (961 lecturas, riegos el 20, 23 y 26/11, termina en 44 %). Son de prueba, no mediciones reales. Para recargarlas: `node web/scripts/datos-demo.mjs` (o `--dry` para ver el resumen).
- Documentación en `docs/`: `documentacion-tecnica` (docx y pdf, mencionan la OLED y umbrales viejos, falta actualizar), `presentacion-grupo.pptx` (21 diapositivas con quién explica qué y guion en las notas) y `capturas/` de escritorio.
- Incajob CLON está **pausado** para liberar cupo gratis.

## Para el día del examen
**Plan acordado (2026-11-28): el lunes o martes por la mañana, antes del examen, dejar la plataforma en «Le toca agua».**
- Lo más simple: con la placa enchufada y mandando lecturas reales, dejar el sensor en la maceta seca (o al aire). La primera lectura real queda por debajo del 30 %, la web pasa a «Le toca agua» y Telegram avisa.
- Las lecturas reales se suman después de los 10 días de práctica (terminan el 29/11 a las 01:15 UTC, en 44 %), así que no hace falta borrar nada.
- Hacerlo con tiempo: si la web pasa 45 min sin datos muestra el aviso de sensor caído, y la placa manda cada 15 min (BOOT fuerza una lectura ya).
- Si no se logra bajar del 30 %, plan B: cargar lecturas que terminen por debajo del 30 % o borrar de `planta-1` las posteriores al último riego (REST con la clave de servicio).

1. Dejar la planta en «Le toca agua» (ver arriba).
2. Placa enchufada a un cargador (no necesita la PC) y con WiFi `ClaroFibra`.
3. Web abierta en la compu y en el celular; Telegram abierto.
4. Regar y apretar BOOT: en 20 a 30 s la web cambia sola y llega el aviso «Riego detectado».
- Plan B si falla el WiFi del lugar: las capturas de la presentación.

## Pendiente
- [ ] Afinar los umbrales de la albahaca (30 % / 45 % / 85 %) con la planta real.
- [ ] Probar la PWA instalada en el celular.
- [x] Documentación técnica actualizada (2026-11-28).
- [ ] Dejar la placa conectada el finde para sumar lecturas reales (soldar antes).
- [ ] Rediseño visual: queda lo hecho; revisar si hace falta más.

## Notas
- Supabase se pausa solo por inactividad (plan gratis): si la web da error 500, reactivar `planta-monitor` en el panel.
- Cargar el firmware con BOOT apretado deja la placa esperando: después hay que desenchufar y volver a enchufar el USB sin tocar BOOT.
- Mientras el botón BOOT esté apretado, el firmware no atiende el serial.
- El MCP de Supabase no ve `planta-monitor`; usar REST con `SUPABASE_SERVICE_ROLE_KEY` de `web/.env.local`.
- Datos de prueba: usar `dispositivo = 'prueba'` y borrarlos al terminar.
- Secretos (`web/.env.local`, `firmware/secrets.h`) fuera de git. Commits sin coautor de Claude.
