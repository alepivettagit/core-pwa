import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import { db } from './config';
import {
  UserProfile,
  ModuleId,
  ThemePreference,
  AiFeaturesConfig,
  HomeCardConfig,
  DEFAULT_AI_FEATURES,
  BenessereFeaturesConfig,
  DEFAULT_BENESSERE_FEATURES,
} from '../types';

/**
 * Riferimento al documento del profilo utente su Firestore (/users/{uid}).
 */
function userRef(uid: string) {
  return doc(db, 'users', uid);
}

/**
 * Crea il profilo utente su Firestore se non esiste ancora.
 * I moduli abilitati partono vuoti per far scattare l'onboarding al primo avvio.
 */
export async function createUserProfileIfMissing(
  uid: string,
  email: string,
  nickname: string
): Promise<UserProfile> {
  const ref = userRef(uid);
  const snapshot = await getDoc(ref);

  if (snapshot.exists()) {
    return snapshot.data() as UserProfile;
  }

  const newProfile: UserProfile = {
    uid,
    email,
    nickname: nickname || email.split('@')[0],
    enabledModules: [], // Vuoto = primo avvio, scatta l'onboarding
    aiFeatures: { ...DEFAULT_AI_FEATURES },
    benessereFeatures: { ...DEFAULT_BENESSERE_FEATURES },
    themePref: 'system',
    joinedLists: [],
    joinedWorkouts: [],
    createdAt: Date.now(),
  };

  await setDoc(ref, newProfile);
  return newProfile;
}

/**
 * Iscrive un listener in tempo reale ai cambiamenti del profilo utente.
 * 
 * @param {string} uid ID utente
 * @param {(profile: UserProfile | null) => void} callback
 * @returns {Unsubscribe}
 */
export function subscribeUserProfile(
  uid: string,
  callback: (profile: UserProfile | null) => void
): Unsubscribe {
  const ref = userRef(uid);
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      callback(snap.data() as UserProfile);
    } else {
      callback(null);
    }
  });
}

/**
 * Aggiorna i moduli abilitati dall'utente (es. dopo l'onboarding o dalle impostazioni).
 */
export async function updateEnabledModules(uid: string, modules: ModuleId[]): Promise<void> {
  await updateDoc(userRef(uid), {
    enabledModules: modules,
  });
}

/**
 * Aggiorna il nickname dell'utente.
 */
export async function updateNickname(uid: string, nickname: string): Promise<void> {
  await updateDoc(userRef(uid), {
    nickname: nickname.trim(),
  });
}

/**
 * Aggiorna la preferenza sul tema (scuro, chiaro, sistema).
 */
export async function updateThemePref(uid: string, theme: ThemePreference): Promise<void> {
  await updateDoc(userRef(uid), {
    themePref: theme,
  });
}

/**
 * Aggiorna la lista preferita/in evidenza per la Home.
 */
export async function updatePinnedList(uid: string, listCode: string | null): Promise<void> {
  await updateDoc(userRef(uid), {
    pinnedListCode: listCode || null,
  });
}

/**
 * Aggiorna le funzionalità IA abilitate dall'utente.
 */
export async function updateAiFeatures(
  uid: string,
  aiFeatures: AiFeaturesConfig
): Promise<void> {
  await updateDoc(userRef(uid), {
    aiFeatures,
  });
}

/**
 * Aggiorna le sotto-sezioni abilitate di Benessere (Palestra, Peso & Progressi).
 */
export async function updateBenessereFeatures(
  uid: string,
  benessereFeatures: BenessereFeaturesConfig
): Promise<void> {
  await updateDoc(userRef(uid), {
    benessereFeatures,
  });
}

/**
 * Aggiorna la configurazione personalizzata delle card della Home (Modalità Costruttore).
 */
export async function updateHomeLayout(uid: string, homeLayout: HomeCardConfig[]): Promise<void> {
  await updateDoc(userRef(uid), {
    homeLayout,
  });
}
