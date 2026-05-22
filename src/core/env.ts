const required = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
  "VITE_GEMINI_API_KEY",
] as const;

export const env = {
  firebase: {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "",
  },
  geminiApiKey: import.meta.env.VITE_GEMINI_API_KEY ?? "",
};

export function getMissingEnv(): string[] {
  return required.filter((k) => !import.meta.env[k]);
}

export const isConfigured = getMissingEnv().length === 0;

*** Add File: src/core/firebase.ts
import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { env, isConfigured } from "./env";

let app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;

export function getFirebase() {
  if (!isConfigured) {
    throw new Error(
      "Firebase no está configurado. Crea un archivo .env.local con las variables VITE_FIREBASE_*"
    );
  }
  if (!app) {
    app = initializeApp(env.firebase);
    _auth = getAuth(app);
    _db = getFirestore(app);
  }
  return { app: app!, auth: _auth!, db: _db! };
}

export const firebaseReady = isConfigured;

*** Add File: src/core/errors.ts
export class AppError extends Error {
  constructor(message: string, public code?: string, public cause?: unknown) {
    super(message);
    this.name = "AppError";
  }
}

export function toAppError(err: unknown, fallback = "Algo ha salido mal"): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof Error) return new AppError(err.message, undefined, err);
  return new AppError(fallback, undefined, err);
}

export function friendlyAuthError(code?: string): string {
  switch (code) {
    case "auth/invalid-email": return "Email no válido.";
    case "auth/email-already-in-use": return "Este email ya está registrado.";
    case "auth/weak-password": return "La contraseña debe tener al menos 6 caracteres.";
    case "auth/wrong-password":
    case "auth/invalid-credential": return "Email o contraseña incorrectos.";
    case "auth/user-not-found": return "No existe una cuenta con ese email.";
    case "auth/too-many-requests": return "Demasiados intentos. Inténtalo más tarde.";
    default: return "Error de autenticación. Inténtalo de nuevo.";
  }
}

*** Add File: src/core/result.ts
export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const err = <E = Error>(error: E): Result<never, E> => ({ ok: false, error });

*** Add File: src/core/constants.ts
export const APP_NAME = "ChefIA Pro";
export const APP_TAGLINE = "Recetas inteligentes con IA";

export const DIETARY_PRESETS = [
  "Sin gluten",
  "Sin lactosa",
  "Vegetariano",
  "Vegano",
  "Sin frutos secos",
  "Bajo en sodio",
  "Bajo en azúcar",
  "Keto",
] as const;

export const COMMON_TOOLS = [
  "Sartén",
  "Olla",
  "Horno",
  "Microondas",
  "Batidora",
  "Licuadora",
  "Procesador de alimentos",
  "Tabla de cortar",
  "Cuchillo",
  "Bol",
  "Báscula",
  "Air fryer",
] as const;
