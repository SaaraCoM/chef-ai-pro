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