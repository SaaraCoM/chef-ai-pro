# Despliegue en Vercel con Supabase y Gemini

## Analisis

La web es una SPA Vite/React. La base de datos, auth y llamadas a Gemini no deben vivir en Vercel: ya estan separadas en Supabase mediante migraciones y Edge Functions.

Vercel solo sirve el frontend compilado. Supabase mantiene:

- Auth de usuarios.
- Base de datos Postgres con RLS.
- Edge Functions `generate-recipe`, `generate-batch-cooking`, `generate-recipe-image`, `apply-coupon` y `stripe-webhook`.
- Secretos privados como `GEMINI_API_KEY`.

## Diseno POO

La app mantiene una separacion por responsabilidades:

- `src/integrations/supabase/client.ts`: cliente unico de Supabase.
- `src/core/env.ts`: configuracion centralizada de entorno.
- `src/services/*`: acceso a casos externos como IA, recetas, perfil, pagos y uso.
- `src/features/*`: pantallas y flujos de usuario.
- `supabase/functions/*`: backend seguro para Gemini y tareas privilegiadas.

No se ha movido logica de Gemini al cliente porque exponer `GEMINI_API_KEY` en Vercel haria publica la clave.

## Estructura del proyecto

```text
chef-ai-pro/
├── src/
│   ├── core/env.ts
│   ├── integrations/supabase/client.ts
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
3. Despliega las funciones de `supabase/functions`.
4. Define estos secretos en Supabase Edge Functions:

```bash
GEMINI_API_KEY=tu_clave_de_gemini
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
STRIPE_SECRET_KEY=opcional_si_usas_stripe
STRIPE_WEBHOOK_SECRET=opcional_si_usas_stripe
COUPON_CODES=opcional
```

5. En Auth, anade la URL final de Vercel a las URLs permitidas y a los redirects. Incluye:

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

Variables de entorno de Vercel:

```bash
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=tu_anon_publishable_key
VITE_SUPABASE_PROJECT_ID=tu_project_ref
```

No pongas `GEMINI_API_KEY` en Vercel como variable `VITE_*`. Debe estar solo en Supabase.

## Codigo

Ya se incluye `vercel.json` para que las rutas internas de React funcionen al recargar paginas como `/generate`, `/saved` o `/reset-password`.

## Explicacion

El flujo final queda asi:

1. El usuario entra en Vercel.
2. React usa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Auth y datos se leen/escriben en Supabase.
4. Cuando se genera una receta, el cliente llama a una Edge Function de Supabase.
5. La Edge Function usa `GEMINI_API_KEY` desde secretos privados y devuelve la respuesta al cliente.
