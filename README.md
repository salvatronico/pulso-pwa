# Pulso — Asistente Personal IA (PWA)

Aplicación web progresiva (PWA) mobile-first con estética Liquid Glass monocromática (claro y oscuro), voz bidireccional en tiempo real con **Gemini Live API** y múltiples agentes especializados en paralelo.

## Capacidades principales

- **Multitarea en paralelo por agente:** perfiles configurables (`Pulso`, `Finanzas`, `Cebra Club`, `Facultad` y nuevos agentes personalizados) con hilos independientes y ejecución simultánea en segundo plano.
- **Motores Gemini 4 configurables:** selección entre `Hydrogen` (`gemini-4-hydrogen`), `Neon` (`gemini-4-neon`) y `Carbon` (`gemini-4-carbon`), con profundidad de pensamiento (`Low`, `Intermedio`, `High`, `Extra High`).
- **Voz en vivo con tokens efímeros:** sesiones WebSocket directas con `gemini-3.8-live` mediante tokens temporales emitidos por el servidor (`/api/live-token`), sin exponer `GEMINI_API_KEY` al navegador.
- **Adjuntos multimodales:** soporte para imágenes, capturas desde el portapapeles y documentos (`PDF`, `CSV`, `TXT`, Office).
- **Organización y cronograma:** vista de calendario semanal/diario por bloques horarios, gestión de tareas con prioridades y hábitos diarios con cálculo de rachas.
- **PWA instalable:** manifiesto web, íconos PNG/SVG y Service Worker (`public/sw.js`).

## Estructura del proyecto

```text
src/
  app/
    api/
      agents/         CRUD de agentes, fijado e íconos
      assistant/      Endpoint multimodal con Gemini 4 + tool calling
      chats/          Historial de conversaciones por agente
      habits/         CRUD y toggle de hábitos
      live-token/     Emisión de tokens efímeros para Gemini Live
      logs/           Bitácora diaria y recordatorios
      settings/       Tema, motor Gemini y profundidad de pensamiento
      state/          Estado consolidado de la aplicación
      tasks/          CRUD de tareas y agenda
      tools/execute/  Ejecución de herramientas para sesiones Live
    globals.css       Tokens claro/oscuro y estilos Liquid Glass
    layout.tsx        Metadatos PWA y viewport móvil
  components/         UI modular (PulsoApp, SideDrawer, ScheduleView, SettingsView, LiveVoiceOverlay)
  lib/                Tipos, persistencia JSON, herramientas del agente y cliente Live dinámico
public/               Manifiesto PWA, Service Worker e íconos SVG/PNG
tests/                Pruebas unitarias e integración con node:test
```

## Configuración local

1. Instalá dependencias:
   ```bash
   npm install
   ```
2. Copiá `.env.example` a `.env.local` y cargá tu clave de Google AI Studio (`https://aistudio.google.com/apikey`):
   ```env
   GEMINI_API_KEY=tu_api_key
   ```
3. Iniciá en modo desarrollo:
   ```bash
   npm run dev
   ```
   Abrí `http://localhost:3000` en tu navegador.

## Scripts de verificación

- `npm run dev`: servidor de desarrollo Next.js.
- `npm run typecheck`: validación estricta de TypeScript (`tsc --noEmit`).
- `npm test`: suite de pruebas automatizadas (`node --test tests/pulso.test.mjs`).
- `npm run build`: compilación optimizada de producción.
- `npm run check`: ejecuta `typecheck`, `test` y `build` en secuencia.
- `npm run clean`: limpia la carpeta `.next`.

## Cómo usarla en el celular

Para que el micrófono y la instalación como PWA funcionen en Android o iPhone, el navegador exige **HTTPS** (salvo `localhost` en la misma PC).

### Opción A — Prueba rápida desde tu PC (túnel HTTPS)
1. Levantá la app en tu PC (`npm run build && npm run start` o `npm run dev`).
2. Exponé el puerto `3000` por HTTPS temporal (por ejemplo con Cloudflare Tunnel `npx cloudflared tunnel --url http://localhost:3000`).
3. Abrí la URL `https://...` en el celular e instalala.

### Opción B — Uso permanente 24/7 en la nube (recomendada)
1. Subí el repositorio a GitHub (opcional para despliegue automático) o desplegalo directo desde CLI a **Vercel** o **Firebase App Hosting**.
2. Configurá la variable secreta `GEMINI_API_KEY` en el panel del hosting.
3. Abrí la URL `https://tu-app...` en el celular:
   - **Android (Chrome):** menú `⋮` → **Instalar aplicación** / **Agregar a pantalla principal**.
   - **iPhone (Safari):** botón **Compartir** → **Agregar a inicio**.

> **Nota sobre persistencia en despliegues serverless:** actualmente la base se guarda en `data/pulso-db.json` (con respaldo automático en el directorio temporal del sistema si el hosting es de solo lectura). Para sincronización permanente multi-dispositivo en serverless, el siguiente paso natural es conectar **Cloud Firestore** en `src/lib/store.ts`.
