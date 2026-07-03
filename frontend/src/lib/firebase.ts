/**
 * Inicialización de Firebase (modo backend en la nube).
 *
 * Si las variables NEXT_PUBLIC_FIREBASE_* están definidas (frontend/.env.local),
 * la app usa Firebase Auth + Firestore como backend. Si no, usa la API REST
 * local (FastAPI en Docker). La detección es automática en lib/api.ts.
 */

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, onAuthStateChanged, type Auth, type User } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function app(): FirebaseApp {
  return getApps()[0] ?? initializeApp(config as Record<string, string>);
}

export function fbAuth(): Auth {
  return getAuth(app());
}

export function fbDb(): Firestore {
  return getFirestore(app());
}

let readyPromise: Promise<User | null> | null = null;

/** Espera a que Firebase Auth restaure la sesión (una sola vez por carga). */
export function authReady(): Promise<User | null> {
  readyPromise ??= new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(fbAuth(), (user) => {
      unsubscribe();
      resolve(user);
    });
  });
  return readyPromise;
}
