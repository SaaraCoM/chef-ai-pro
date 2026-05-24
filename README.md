# ChefIA Pro

Aplicación web profesional de recetas con IA. Genera, ajusta, cocina paso a paso, exporta a PDF y guarda recetas en tu cuenta.

## Stack
React 18 · TypeScript · Vite · Tailwind · shadcn/ui · React Router · TanStack Query · Zustand · React Hook Form + Zod · Framer Motion · Lovable Cloud (auth + base de datos) · Lovable AI Gateway (Gemini) · jsPDF

## Configuración

Este proyecto usa **Lovable Cloud**, así que **no necesitas cuentas externas ni claves manuales**. El backend (auth, base de datos, edge functions) y el acceso al modelo Gemini ya están provisionados.

Las variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_SUPABASE_PROJECT_ID` se inyectan automáticamente en `.env` por Lovable. No las edites a mano.

### Backend incluido
- **Auth** email/contraseña vía Lovable Cloud (auto-confirm habilitado para desarrollo).
- **Base de datos** Postgres con tablas `profiles` y `recipes` y RLS por usuario.
- **Edge function** `generate-recipe` que llama al **Lovable AI Gateway** (modelo `google/gemini-2.5-flash`). La API key nunca toca el cliente.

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
