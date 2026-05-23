# ChefIA Pro

Aplicación web profesional de recetas con IA. Genera, ajusta, cocina paso a paso, exporta a PDF y guarda recetas en tu cuenta.

## Stack
React 18 · TypeScript · Vite · Tailwind · shadcn/ui · React Router · TanStack Query · Zustand · React Hook Form + Zod · Framer Motion · Firebase Auth + Firestore · Google Gemini · jsPDF

## Configuración

### Variables de entorno

Crea un archivo `.env.local` en la raíz del proyecto (`cp .env.example .env.local`) y completa las siguientes variables:

| Variable | Origen / Descripción |
|----------|---------------------|
| `VITE_FIREBASE_API_KEY` | Firebase Console → Configuración del proyecto → SDK de Firebase → `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Console → Configuración del proyecto → SDK de Firebase → `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Console → Configuración del proyecto → SDK de Firebase → `projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Console → Configuración del proyecto → SDK de Firebase → `storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Console → Configuración del proyecto → SDK de Firebase → `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | Firebase Console → Configuración del proyecto → SDK de Firebase → `appId` |
| `VITE_GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) → Crear clave de API → Copiar |

#### Ejemplo de `.env.local`

```env
VITE_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
VITE_FIREBASE_AUTH_DOMAIN=chefia-pro.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=chefia-pro
VITE_FIREBASE_STORAGE_BUCKET=chefia-pro.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef1234567890abcdef
VITE_GEMINI_API_KEY=AIzaSyYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY
```

> **Nota:** No compartas ni subas `.env.local` al repositorio. Está excluido por `.gitignore`.

### Pasos de Firebase

1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/).
2. Registra una app web y copia las credenciales del SDK al `.env.local`.
3. Activa **Authentication** → Método **Email/Password**.
4. Crea una base de datos **Firestore** en modo producción.
5. Ve a **Reglas** de Firestore y pega el contenido de `firestore.rules`.
6. Ejecuta `bun install && bun run dev`.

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
