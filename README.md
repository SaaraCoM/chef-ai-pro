# ChefIA Pro

Aplicación web profesional de recetas con IA. Genera, ajusta, cocina paso a paso, exporta a PDF y guarda recetas en tu cuenta.

## Stack
React 18 · TypeScript · Vite · Tailwind · shadcn/ui · React Router · TanStack Query · Zustand · React Hook Form + Zod · Framer Motion · Firebase Auth + Firestore · Google Gemini · jsPDF

## Configuración

1. `cp .env.example .env.local` y rellena las variables:
   - `VITE_FIREBASE_*`: desde la consola de Firebase (Project Settings → SDK config).
   - `VITE_GEMINI_API_KEY`: desde [Google AI Studio](https://aistudio.google.com/apikey).
2. En Firebase: habilita Authentication (Email/Password) y crea una base Firestore.
3. Despliega las reglas de `firestore.rules`.
4. `bun install && bun run dev`.

## Seguridad de API keys
La clave Gemini va embebida en el bundle cliente (MVP). Para producción:
- Mover la llamada a un proxy server / Firebase Cloud Function.
- Activar App Check, cuotas y restricciones por dominio en Google Cloud.
- No commitear `.env.local`.

## Estructura
`src/{app,core,models,services,repositories,features,components,pages}` — separación por capas con servicios desacoplados.

## Funcionalidades implementadas
- Auth email/password con perfil en Firestore
- Generación de recetas con Gemini (prompt culinario completo)
- Vista de receta: detalles, dificultad, tiempo, kcal
- Ajuste dinámico de raciones con escalado proporcional (baseQuantity/baseServings)
- Edición de ingredientes (eliminar / sustituir) y utensilios
- Modo cocinar diapositivas con animaciones y temporizadores (iniciar/pausar/reset)
- Exportar PDF visual descargable y compartible (Web Share API)
- Guardar/listar/buscar/eliminar recetas en Firestore por usuario
- UI premium responsive (glassmorphism, gradientes cálidos, mobile-first)
