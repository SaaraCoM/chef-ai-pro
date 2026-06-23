# Despliegue en Vercel con Supabase y Vercel AI Gateway

## Analisis

La web es una SPA Vite/React desplegada en Vercel. El frontend llama al backend serverless de Vercel en `/api`.

Supabase mantiene:

- Auth de usuarios.
- Base de datos Postgres con RLS.
- RPC de limites de uso.
- Cache de recetas.
- Datos de perfiles y suscripciones.

Vercel mantiene:

- Frontend compilado en `dist`.
- Endpoints `/api/*`.
- Generacion de recetas mediante Vercel AI Gateway como proveedor principal.
- Gemini como fallback backend cuando AI Gateway falla y queda tiempo seguro.
- Stripe Checkout y webhooks.

Las Edge Functions de Supabase pueden seguir existiendo para compatibilidad o migraciones pendientes, pero el flujo principal de generacion de recetas desde la app usa `/api/generate-recipe`.

## Diseno

La separacion de responsabilidades actual queda asi:

- `src/integrations/supabase/client.ts`: cliente publico de Supabase para Auth y datos permitidos por RLS.
- `src/core/env.ts`: configuracion de entorno del frontend.
- `src/services/geminiRecipeAIService.ts`: cliente frontend del endpoint `/api/generate-recipe`.
- `api/generate-recipe.ts`: backend principal de generacion, cache, limites, validacion y fallback IA.
- `server/*`: helpers compartidos de backend para CORS, Supabase, rate limit, entitlements y sanitizacion.
- `supabase/migrations/*`: esquema, RLS, triggers y RPC.

Las claves privadas nunca deben exponerse como variables `VITE_*`.

## Estructura del proyecto

```text
chef-ai-pro/
├── api/
│   ├── generate-recipe.ts
│   ├── import-recipe.ts
│   ├── generate-batch-cooking.ts
│   ├── generate-recipe-image.ts
│   └── stripe-webhook.ts
├── server/
│   ├── aiGatewayEnv.ts
│   ├── cors.ts
│   ├── supabaseEnv.ts
│   ├── rateLimit.ts
│   └── inputSanitizer.ts
├── src/
│   ├── core/
│   ├── integrations/
│   ├── services/
│   └── features/
├── supabase/
│   ├── migrations/
│   └── functions/
├── vercel.json
└── .env.example
```

## Configuracion en Supabase

1. Crea o usa un proyecto Supabase.
2. Aplica las migraciones de `supabase/migrations`.
3. Revisa que las tablas expuestas tengan RLS.
4. En Auth, anade la URL final de Vercel a las URLs permitidas y redirects:

```text
https://tu-dominio.vercel.app
https://tu-dominio.vercel.app/reset-password
```

## Configuracion en Vercel

Build settings:

```text
Framework Preset: Vite
Build Command: npm run build
Output Directory: dist
Install Command: npm install
```

Variables publicas del frontend:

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

# Vercel AI Gateway
AI_GATEWAY_API_KEY=
VERCEL_AI_API=
AI_GATEWAY_MODEL=mistral/mistral-small
AI_GATEWAY_TEXT_MODEL=mistral/mistral-small
AI_GATEWAY_IMAGE_MODEL=openai/gpt-image-1-mini
AI_GATEWAY_TIMEOUT_MS=18000
AI_GATEWAY_REPAIR_TIMEOUT_MS=5000
RECIPE_GENERATION_TOTAL_BUDGET_MS=56000
RECIPE_MAX_OUTPUT_TOKENS=2200
RECIPE_REPAIR_MAX_OUTPUT_TOKENS=1500
AI_PROVIDER_CIRCUIT_ENABLED=false
AI_PROVIDER_CIRCUIT_FAILURES=4
AI_PROVIDER_CIRCUIT_COOLDOWN_MS=30000
USER_RATE_LIMIT_PER_MINUTE=20
USER_RATE_LIMIT_WINDOW_SECONDS=60

# Fallback Gemini
GEMINI_API_KEY=
GEMINI_RECIPE_MODEL=gemini-2.0-flash-lite
GEMINI_RECIPE_TIMEOUT_MS=14000

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_MONTHLY_PRICE_ID=
STRIPE_YEARLY_PRICE_ID=

APP_URL=
CORS_ALLOWED_ORIGINS=
```

`SUPABASE_SERVICE_ROLE_KEY`, `AI_GATEWAY_API_KEY`/`VERCEL_AI_API`, `GEMINI_API_KEY` y secretos de Stripe deben existir solo en backend. Nunca deben tener prefijo `VITE_*`.

Si los logs muestran `Unauthenticated request to AI Gateway`, no es un fallo del modelo. Falta `AI_GATEWAY_API_KEY` valida en el entorno de Vercel o el OIDC del proyecto no esta disponible. Configura `AI_GATEWAY_API_KEY` en Preview y Production y vuelve a desplegar.

## OIDC local de Vercel AI Gateway

Para desarrollo local con Vercel AI Gateway:

```bash
vercel link
vercel env pull
```

En PowerShell, si `vercel` esta bloqueado por politica de ejecucion, usa:

```bash
vercel.cmd link
vercel.cmd env pull
```

## Flujo de generacion

1. El usuario genera una receta desde React.
2. El frontend llama a `/api/generate-recipe` con el token de Supabase.
3. Vercel valida Auth con Supabase.
4. Vercel comprueba rate limit, premium y cache.
5. Vercel intenta generar con AI Gateway.
6. Si AI Gateway falla y queda presupuesto de tiempo, Vercel intenta Gemini.
7. Si ambos proveedores fallan por timeout o disponibilidad, Vercel devuelve un error recuperable y no guarda ninguna receta.
8. La respuesta se normaliza, valida, cachea cuando procede y devuelve con contrato estable:

```json
{
  "ok": true,
  "data": { "recipe": {} },
  "meta": {
    "requestId": "string",
    "provider": "vercel-ai-gateway",
    "model": "string",
    "cached": false,
    "fallbackUsed": false,
    "latencyMs": 0,
    "schemaVersion": "recipe.v1"
  }
}
```

## Verificacion

Antes de desplegar:

```bash
npm test
npm run build
```

Para revisar el backend de generacion:

```bash
npx tsc --noEmit --target ES2022 --lib ES2023,DOM --module ESNext --moduleResolution bundler --skipLibCheck --strict false api/generate-recipe.ts server/aiGatewayEnv.ts server/cors.ts server/supabaseEnv.ts server/rateLimit.ts server/inputSanitizer.ts server/entitlements.ts server/culinaryPromptGuard.ts
```
