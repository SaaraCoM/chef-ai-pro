# NotCooked

Aplicacion web profesional de recetas con IA. Genera, ajusta, cocina paso a paso, exporta a PDF y guarda recetas en tu cuenta.

## Stack

React 18 · TypeScript · Vite · Tailwind · shadcn/ui · React Router · TanStack Query · Zustand · React Hook Form + Zod · Framer Motion · Supabase · Gemini · jsPDF

## Configuracion

Este proyecto usa Supabase para auth, base de datos y Edge Functions. El frontend puede publicarse en Vercel como una SPA Vite.

Variables del frontend:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_SUPABASE_PROJECT_ID=
```

Secretos privados de Supabase Edge Functions:

```bash
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_PUBLISHABLE_KEY=
GEMINI_API_KEY=
SUPABASE_SERVICE_ROLE_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
COUPON_CODES=
```

Variables privadas que tambien deben existir en Vercel si usas los endpoints `/api` de pagos o los fallbacks de IA:

```bash
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_MONTHLY_PRICE_ID=
STRIPE_YEARLY_PRICE_ID=
PAYPAL_CLIENT_ID=
PAYPAL_CLIENT_SECRET=
PAYPAL_MODE=
PAYPAL_MONTHLY_PLAN_ID=
PAYPAL_YEARLY_PLAN_ID=
PAYPAL_WEBHOOK_ID=
```

`SUPABASE_URL` puede omitirse en Vercel si `VITE_SUPABASE_URL` ya esta configurada, pero `SUPABASE_SERVICE_ROLE_KEY` nunca debe ser `VITE_*`.
La clave de Gemini y la service role de Supabase no deben exponerse en el cliente ni en variables `VITE_*`.

### Backend incluido

- Auth email/password via Supabase.
- Base de datos Postgres con RLS por usuario.
- Edge Functions para recetas, batch cooking, imagenes, cupones y webhook de Stripe.
- Cache de recetas por usuario y limites de uso para usuarios gratuitos.

### Ejecutar localmente

```bash
npm install
npm run dev
```

### Publicar

Consulta [DEPLOYMENT.md](./DEPLOYMENT.md) para publicar en Vercel con Supabase y Gemini.

## Estructura

`src/{app,core,models,services,repositories,features,components,pages}` mantiene separacion por capas con servicios desacoplados.

## Funcionalidades implementadas

- Auth email/password con perfil auto-creado por trigger en la base de datos.
- Generacion de recetas con Gemini mediante Edge Function segura.
- Vista de receta con detalles, dificultad, tiempo y kcal.
- Ajuste dinamico de raciones con escalado proporcional.
- Edicion de ingredientes y utensilios.
- Modo cocinar con pasos y temporizadores.
- Exportar PDF visual descargable y compartible.
- Guardar, listar, buscar y eliminar recetas en base de datos por usuario.
- Funciones premium: modo nevera, meal planner, batch cooking e imagenes.
