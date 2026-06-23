# NotCooked

Aplicacion web profesional de recetas con IA. Genera, ajusta, cocina paso a paso, exporta a PDF y guarda recetas en tu cuenta.

## Stack

React 18 · TypeScript · Vite · Tailwind · shadcn/ui · React Router · TanStack Query · Zustand · React Hook Form + Zod · Framer Motion · Supabase · Vercel AI Gateway · Gemini fallback · jsPDF

## Configuracion

Este proyecto usa Supabase para auth y base de datos. El frontend y los endpoints `/api` se publican en Vercel como una app Vite con funciones serverless.

Variables del frontend:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_SUPABASE_PROJECT_ID=
```

Variables privadas de backend en Vercel:

```bash
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=

AI_GATEWAY_API_KEY=
VERCEL_AI_API=
AI_GATEWAY_MODEL=xai/grok-4.1-fast-non-reasoning
AI_GATEWAY_TEXT_MODEL=xai/grok-4.1-fast-non-reasoning
AI_GATEWAY_IMAGE_MODEL=recraft/recraft-v4.1-utility
AI_GATEWAY_TIMEOUT_MS=18000
AI_GATEWAY_REPAIR_TIMEOUT_MS=5000
USER_RATE_LIMIT_PER_MINUTE=20
USER_RATE_LIMIT_WINDOW_SECONDS=60

GEMINI_API_KEY=
GEMINI_RECIPE_MODEL=gemini-2.0-flash-lite
GEMINI_RECIPE_TIMEOUT_MS=14000
AI_PROVIDER_CIRCUIT_ENABLED=false

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_MONTHLY_PRICE_ID=
STRIPE_YEARLY_PRICE_ID=

APP_URL=
CORS_ALLOWED_ORIGINS=
```

`SUPABASE_URL` puede omitirse en Vercel si `VITE_SUPABASE_URL` ya esta configurada, pero `SUPABASE_SERVICE_ROLE_KEY` nunca debe ser `VITE_*`.
Las claves de Gemini, Vercel AI Gateway, Stripe y la service role de Supabase no deben exponerse en el cliente ni en variables `VITE_*`.

### Verificar AI Gateway localmente

Guarda tu clave en `.env.local`:

```bash
AI_GATEWAY_API_KEY=
AI_GATEWAY_TEXT_MODEL=xai/grok-4.1-fast-non-reasoning
```

Despues ejecuta:

```bash
npm run verify:ai-gateway
```

Si este comando falla, el problema esta en la clave/modelo/cuota de Vercel AI Gateway, no en la pantalla de recetas.

Si aparece `Unauthenticated request to AI Gateway`, falta autenticacion valida. Solucion recomendada:

```bash
AI_GATEWAY_API_KEY=tu_clave_de_vercel_ai_gateway
```

En local debe estar en `.env.local`. En Vercel debe existir en Project Settings -> Environment Variables para Preview y Production. `VERCEL_OIDC_TOKEN` solo funciona si el proyecto esta correctamente linkado con Vercel; para evitar fallos opacos, usa `AI_GATEWAY_API_KEY`.

### Backend incluido

- Auth email/password via Supabase.
- Base de datos Postgres con RLS por usuario.
- Vercel Functions para recetas, importacion, batch cooking, imagenes, pagos y webhooks.
- Vercel AI Gateway como proveedor principal de IA.
- Gemini como fallback backend.
- Circuit breaker en backend para no insistir en proveedores que acaban de fallar.
- Cache de recetas por usuario y limites de uso para usuarios gratuitos.
- Supabase Edge Functions pueden existir por compatibilidad, pero no son el flujo principal de generacion desde la app.

### Ejecutar localmente

```bash
npm install
npm run dev
```

Para desarrollo local con Vercel AI Gateway:

```bash
vercel.cmd link
vercel.cmd env pull
```

### Publicar

Consulta [DEPLOYMENT.md](./DEPLOYMENT.md) para publicar en Vercel con Supabase y Vercel AI Gateway.

## Estructura

`src/{app,core,models,services,repositories,features,components,pages}` mantiene separacion por capas con servicios desacoplados.

## Funcionalidades implementadas

- Auth email/password con perfil auto-creado por trigger en la base de datos.
- Generacion de recetas mediante `/api/generate-recipe`, con Vercel AI Gateway como proveedor principal y Gemini como fallback backend.
- Vista de receta con detalles, dificultad, tiempo y kcal.
- Ajuste dinamico de raciones con escalado proporcional.
- Edicion de ingredientes y utensilios.
- Modo cocinar con pasos y temporizadores.
- Exportar PDF visual descargable y compartible.
- Guardar, listar, buscar y eliminar recetas en base de datos por usuario.
- Funciones premium: modo nevera, meal planner, batch cooking e imagenes.
