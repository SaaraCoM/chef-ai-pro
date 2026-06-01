# ChefIA Pro

Aplicación web profesional de recetas con IA. Genera, ajusta, cocina paso a paso, exporta a PDF y guarda recetas en tu cuenta.

## Stack
React 18 · TypeScript · Vite · Tailwind · shadcn/ui · React Router · TanStack Query · Zustand · React Hook Form + Zod · Framer Motion · Lovable Cloud (auth + base de datos) · Lovable AI Gateway (Gemini) · jsPDF

## Configuración

Este proyecto usa **Lovable Cloud**, así que **no necesitas cuentas externas ni claves manuales**. El backend (auth, base de datos, edge functions) y el acceso al modelo Gemini ya están provisionados.

Las variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_SUPABASE_PROJECT_ID` se inyectan automáticamente en `.env` por Lovable. No las edites a mano.

### Backend incluido
- **Auth** email/contraseña vía Lovable Cloud (auto-confirm habilitado para desarrollo).
- **Base de datos** Postgres con tablas `profiles`, `recipes`, `usage_limits`, `meal_plans` y `ai_usage_logs` con RLS por usuario.
- **Edge function** `generate-recipe` que llama directamente a la **Gemini API** (modelo `gemini-2.5-flash-lite` por defecto, configurable vía `GEMINI_MODEL`). La API key vive solo en Supabase secrets, nunca toca el frontend.

## IA: configurar Gemini (bajo coste)

Arquitectura: **Frontend React → Supabase Edge Function `generate-recipe` → Gemini API**. El frontend nunca llama a Gemini directamente.

1. Crea una API key gratis en [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Añádela como secret en Supabase con nombre `GEMINI_API_KEY` (en Lovable Cloud: Project → Settings → Secrets). Opcionalmente añade `GEMINI_MODEL` (por defecto `gemini-2.5-flash-lite`, el modelo más barato).
3. La edge function se despliega automáticamente al guardar cambios. Para forzar un redeploy, edita y guarda `supabase/functions/generate-recipe/index.ts`.
4. Prueba la generación desde la app: `/generator` o `/fridge`.

**Nunca pongas `GEMINI_API_KEY` en `.env` del frontend ni en variables `VITE_*`.** Cualquier valor `VITE_*` se publica al navegador.

### Control de costes (ya activo)
- Modelo barato por defecto: `gemini-2.5-flash-lite`.
- Usuarios free: máximo **5 recetas/día** (forzado server-side en la edge function).
- Premium: sin límites diarios.
- `maxOutputTokens` y tamaño máximo de prompt acotados.
- Logs mínimos por llamada en `ai_usage_logs` (usuario, feature, modelo, estado, fecha).

Si Gemini falla por rate-limit o error, el frontend muestra: _"No se ha podido generar la receta ahora mismo. Inténtalo de nuevo en unos minutos."_

### Ejecutar localmente
```bash
bun install
bun run dev
```

## Estructura
`src/{app,core,models,services,repositories,features,components,pages}` — separación por capas con servicios desacoplados.

## Funcionalidades implementadas
- Auth email/password con perfil auto-creado por trigger en la base de datos
- Generación de recetas con Gemini vía edge function segura (AI Gateway)
- Vista de receta: detalles, dificultad, tiempo, kcal
- Ajuste dinámico de raciones con escalado proporcional (baseQuantity/baseServings)
- Edición de ingredientes (eliminar / sustituir) y utensilios
- Modo cocinar diapositivas con animaciones y temporizadores (iniciar/pausar/reset)
- Exportar PDF visual descargable y compartible (Web Share API)
- Guardar/listar/buscar/eliminar recetas en la base de datos por usuario (RLS)
- UI premium responsive (glassmorphism, gradientes cálidos, mobile-first)
