import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { auth } from './config';
import { createUserProfileIfMissing } from './userProfile';

/**
 * Registra un nuovo utente con Email e Password, e inizializza il documento del profilo utente su Firestore.
 * 
 * @param {string} email Email dell'utente
 * @param {string} password Password (minimo 6 caratteri per Firebase)
 * @param {string} nickname Nome visualizzato dall'utente (es. nelle liste condivise)
 * @returns {Promise<User>} L'oggetto User di Firebase Auth
 */
export async function registerWithEmail(email: string, password: string, nickname: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const user = credential.user;
  
  // Inizializza il profilo utente su Firestore
  await createUserProfileIfMissing(user.uid, user.email || email, nickname.trim());
  return user;
}

/**
 * Autentica un utente esistente tramite Email e Password.
 * 
 * @param {string} email Email
 * @param {string} password Password
 * @returns {Promise<User>}
 */
export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

/**
 * Disconnette l'utente e azzera lo stato locale della sessione.
 */
export async function logOut(): Promise<void> {
  await firebaseSignOut(auth);
}

/**
 * Invia l'email per il recupero della password smarrita.
 * 
 * @param {string} email
 */
export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

/**
 * Registra un listener per i cambiamenti di stato dell'autenticazione.
 * 
 * @param {(user: User | null) => void} callback Funzione richiamata al cambio utente
 * @returns {() => void} Funzione unsubscribe per rimuovere il listener
 */
export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}
