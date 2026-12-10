import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore
} from 'firebase/firestore';

/**
 * Configurazione Firebase caricata dalle variabili d'ambiente (.env.local).
 * Richiede un file .env.local configurato a partire da .env.example.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Inizializzazione singleton dell'app Firebase
export const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Inizializzazione Firebase Authentication
export const auth: Auth = getAuth(app);

/**
 * Inizializzazione Cloud Firestore con supporto offline IndexedDB avanzato.
 * L'opzione persistentLocalCache con persistentMultipleTabManager consente a Core
 * di funzionare contemporaneamente su più schede del browser senza conflitti di lock offline,
 * sincronizzando automaticamente le scritture sul cloud non appena la rete torna disponibile.
 */
export const db: Firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
