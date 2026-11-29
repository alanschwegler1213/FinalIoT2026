# Estado del proyecto

Última actualización: 2026-11-24 (placa soldada; sensor y OLED defectuosos, hay que reemplazarlos)

## Hecho
- Repo `alanschwegler1213/FinalIoT2026` vinculado a esta carpeta; `main` tiene backend, web, firmware y docs.
- Supabase `planta-monitor` (São Paulo). Tabla `lecturas` con RLS, índice único (dispositivo, medido_en), política de lectura anon y Realtime (migraciones 001 y 002).
- Backend en `web/`: `POST /api/lecturas` (token Bearer, validación, duplicados ignorados, 5 min de tolerancia de reloj, responde textos para la OLED), `GET /api/lecturas?horas=`, `GET /api/estado`. Cálculo en `web/lib/estado.ts` y `web/lib/humedad.ts`.
- Web en `web/app/Panel.tsx`: estado actual, gráfico 6 h/24 h/7 d/30 d, riegos detectados, ficha de la albahaca, Realtime, PWA instalable. Diseño provisorio.
- **Desplegado en Vercel**: https://monitor-albahaca.vercel.app (proyecto `monitor-albahaca`; `vercel deploy --prod` desde `web/`; variables ya cargadas).
- Firmware `firmware/humedad_wifi/`: mediana de 9 muestras, buffer en RTC_NOINIT (200 lecturas), NTP, HTTPS (raíces ISRG X1 y GTS R1), watchdog 120 s, OLED con 3 vistas, apagado 22-06, botón BOOT. `secrets.h` completo en la PC (fuera de git).
- **Placa probada**: se conecta a WiFi (`ClaroFibra`, 2,4 GHz), sincroniza NTP y manda POST con 201 que llega a la web. Puerto COM6.
- arduino-cli 1.6.0 instalado (`C:\Program Files\Arduino CLI`). FQBN `esp32:esp32:esp32c3:CDCOnBoot=cdc`.
- Incajob CLON está **pausado** para liberar cupo gratis (reactivar solo si hay cupo).

## Actualización 2026-11-27 (esto reemplaza lo de abajo sobre sensor y OLED defectuosos)
- **La causa era el pin G de la placa**: no hacía contacto con la protoboard (y estuvo desoldado). Sin tierra firme, el sensor leía valores trabados y la OLED no prendía. El sensor no estaba roto.
- G y 3.3 por la protoboard fallan: se soldaron cables directo a esos pines. El sensor quedó con negro (G) y rojo (3.3) soldados a la placa y amarillo (AOUT) en la protoboard, fila del GPIO3.
- **Calibración medida**: seco (aire) 3115, agua hasta la línea 1480. Cargada en `web/lib/humedad.ts` y en el firmware. Con el WiFi prendido el sensor lee igual.
- OLED: no se usa por ahora; puede que tampoco estuviera rota (su GND pasaba por el mismo pin G). El firmware sigue intentando usarla y sigue si no la encuentra.
- El proyecto Supabase se había pausado solo (inactividad): reactivarlo en el panel si la web da error 500.
- Base limpiada: se borraron los 672 datos de `prueba` y las lecturas falsas de `planta-1`.

## Bloqueo anterior (2026-11-24, ya resuelto)
- Placa soldada. Firmware real cargado: WiFi, NTP y POST 201 funcionan (hizo falta `WiFi.setTxPower(WIFI_POWER_8_5dBm)`: la antena de la SuperMini no conecta a potencia máxima).
- **Sensor defectuoso**: clon v1.2 con chip NE555 detrás de un regulador 662K de 3,3 V; el NE555 necesita ≥4,5 V y no oscila. Lee ~2830 en aire, agua y mano (también con 5 V). Comprar uno con **TLC555** (funciona a 3,3 V).
- **OLED defectuosa**: responde por I2C en 0x3C y acepta todos los comandos (incluido "todos los píxeles encendidos", 0xA5), pero el panel queda negro. Comprar otra.
- El GPIO7 de la placa no hace contacto: SCL pasó al GPIO10.
- Mientras tanto, desenchufar la placa: manda crudo≈4095 (0 %) cada 15 min.

## Cableado actual (protoboard, USB hacia la fila 1; filas 3-10)
- Sensor: negro h4 (G), rojo h3 (5 V; con un sensor TLC555 pasar a h5 = 3,3 V), amarillo h7 (GPIO3).
- OLED: GND j4, VCC j3 (5 V), SDA a4 (GPIO6), SCL a8 (GPIO10).

## Pendiente
- [ ] Reemplazar sensor (TLC555) y OLED.
- [ ] Calibrar SECO/MOJADO con la maceta real (valores provisorios 2800/1300 en `web/lib/humedad.ts` Y en `firmware/humedad_wifi/humedad_wifi.ino`) y ajustar umbrales de la albahaca (30 %/45 %).
- [ ] Borrar los datos simulados: `delete from public.lecturas where dispositivo = 'prueba'` (y las lecturas reales falsas del 2026-11-24).
- [ ] Probar PWA instalada en el celular.
- [ ] Rediseño visual de la web.
- [ ] Documentación en `docs/` (diagramas, calibración, pruebas).

## Notas
- Cargar el firmware con BOOT apretado deja la placa esperando: después hay que desenchufar y volver a enchufar el USB sin tocar BOOT.
- Mientras el botón BOOT esté apretado, el firmware no atiende el serial (espera a que se suelte).
- Skills y hooks: no hacen falta por ahora.
