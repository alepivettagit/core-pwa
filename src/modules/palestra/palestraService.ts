import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { WorkoutRoutine, WorkoutDay, Exercise, PersonalLoads } from './types';
import { generateShareCode, normalizeShareCode } from '../../core/lib/shareCode';

/**
 * Ascolta in tempo reale tutte le schede di allenamento a cui partecipa l'utente.
 * 
 * @param {string} userId UID dell'utente corrente
 * @param {(workouts: WorkoutRoutine[]) => void} callback Notifica la lista aggiornata
 * @returns {() => void} Funzione di unsubscribe per smontare il listener
 */
export function subscribeUserWorkouts(
  userId: string,
  callback: (workouts: WorkoutRoutine[]) => void
): () => void {
  const workoutsRef = collection(db, 'workouts');
  const q = query(workoutsRef, where('members', 'array-contains', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: WorkoutRoutine[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as WorkoutRoutine;
        items.push({
          ...data,
          code: docSnap.id // L'ID del documento è il codice a 6 caratteri
        });
      });
      // Ordina le schede per ultima modifica decrescente
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      callback(items);
    },
    (error) => {
      console.error('[PalestraService] Errore ascolto schede:', error);
      callback([]);
    }
  );
}

/**
 * Ascolta i carichi personali dell'utente per una determinata scheda.
 * I carichi personali risiedono in una sotto-collezione dell'utente (/users/{uid}/workoutLoads/{code})
 * così che ogni amico possa annotare i propri kg senza sovrascrivere quelli dell'altro.
 * 
 * @param {string} userId UID dell'utente
 * @param {string} workoutCode Codice a 6 caratteri della scheda
 * @param {(loads: PersonalLoads) => void} callback Notifica la mappa carichi { [exerciseId]: kg }
 * @returns {() => void} Funzione di unsubscribe
 */
export function subscribePersonalLoads(
  userId: string,
  workoutCode: string,
  callback: (loads: PersonalLoads) => void
): () => void {
  const loadDocRef = doc(db, 'users', userId, 'workoutLoads', workoutCode);

  return onSnapshot(
    loadDocRef,
    (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.data() as PersonalLoads);
      } else {
        callback({});
      }
    },
    (error) => {
      console.error('[PalestraService] Errore ascolto carichi personali:', error);
      callback({});
    }
  );
}

/**
 * Crea una nuova scheda di allenamento con codice univoco a 6 caratteri.
 * 
 * @param {string} userId UID del creatore
 * @param {string} name Titolo della scheda
 * @param {string} [description] Note generali o obiettivo
 * @param {WorkoutDay[]} [days] Giorni e split iniziali
 * @returns {Promise<string>} Il codice univoco generato
 */
export async function createWorkout(
  userId: string,
  name: string,
  description?: string,
  exercises?: Exercise[],
  days?: WorkoutDay[]
): Promise<string> {
  const code = generateShareCode();
  const now = Date.now();

  const routine: WorkoutRoutine = {
    code,
    name: name.trim(),
    description: description?.trim() || '',
    createdBy: userId,
    members: [userId],
    exercises: exercises || [],
    days: days || (exercises ? [{ id: 'default', label: 'Esercizi', exercises }] : []),
    createdAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, 'workouts', code), routine);
  return code;
}

/**
 * Consente a un utente di unirsi a una scheda esistente inserendo il codice di invito.
 * 
 * @param {string} userId UID dell'utente che si unisce
 * @param {string} rawCode Codice a 6 caratteri inserito (es. 'plst88')
 * @returns {Promise<WorkoutRoutine>} La scheda a cui si è unito
 */
export async function joinWorkoutByCode(
  userId: string,
  rawCode: string
): Promise<WorkoutRoutine> {
  const code = normalizeShareCode(rawCode);
  if (code.length !== 6) {
    throw new Error('Il codice scheda deve essere esattamente di 6 caratteri.');
  }

  const routineRef = doc(db, 'workouts', code);

  try {
    // Conforme alla regola isSelfJoin(): aggiorna solo members senza lettura preventiva
    await updateDoc(routineRef, {
      members: arrayUnion(userId),
    });
  } catch (error) {
    console.error('Errore joinWorkoutByCode:', error);
    throw new Error(`Nessuna scheda trovata con il codice "${code}".`);
  }

  const snap = await getDoc(routineRef);
  if (!snap.exists()) {
    throw new Error(`Nessuna scheda trovata con il codice "${code}".`);
  }

  const routine = snap.data() as WorkoutRoutine;
  return { ...routine, code };
}

/**
 * Abbandona una scheda di allenamento condivisa.
 * 
 * @param {string} userId UID dell'utente
 * @param {string} code Codice della scheda
 */
export async function leaveWorkout(userId: string, code: string): Promise<void> {
  const routineRef = doc(db, 'workouts', code);
  // Conforme alla regola isSelfLeave(): modifica esclusivamente il campo members
  await updateDoc(routineRef, {
    members: arrayRemove(userId),
  });
}

/**
 * Elimina definitivamente una scheda. Solo il creatore o i membri rimasti possono farlo.
 * 
 * @param {string} code Codice della scheda
 */
export async function deleteWorkout(code: string): Promise<void> {
  await deleteDoc(doc(db, 'workouts', code));
}

/**
 * Aggiorna i dati o gli esercizi della scheda condivisa.
 * 
 * @param {string} code Codice della scheda
 * @param {Partial<WorkoutRoutine>} updates Campi modificati
 */
export async function updateWorkout(
  code: string,
  updates: Partial<WorkoutRoutine>
): Promise<void> {
  const routineRef = doc(db, 'workouts', code);
  await updateDoc(routineRef, {
    ...updates,
    updatedAt: Date.now()
  });
}

/**
 * Duplica una scheda condivisa creando una copia personale con un nuovo codice a 6 caratteri.
 * Molto utile quando un amico ti condivide una scheda e vuoi personalizzarla liberamente.
 * 
 * @param {string} userId UID dell'utente
 * @param {WorkoutRoutine} original Scheda originale da duplicare
 * @returns {Promise<string>} Il nuovo codice generato
 */
export async function duplicateWorkout(
  userId: string,
  original: WorkoutRoutine
): Promise<string> {
  const newCode = generateShareCode();
  const now = Date.now();

  // Rigenera gli ID univoci dei giorni e degli esercizi per evitare collisioni
  const clonedDays: WorkoutDay[] = (original.days || []).map((day) => ({
    id: crypto.randomUUID(),
    label: day.label,
    weekday: day.weekday,
    exercises: (day.exercises || []).map((ex) => ({
      ...ex,
      id: crypto.randomUUID()
    }))
  }));

  const copy: WorkoutRoutine = {
    code: newCode,
    name: `${original.name} (Copia)`,
    description: original.description || '',
    createdBy: userId,
    members: [userId],
    days: clonedDays,
    createdAt: now,
    updatedAt: now
  };

  await setDoc(doc(db, 'workouts', newCode), copy);
  return newCode;
}

/**
 * Salva il carico personale dell'utente per uno specifico esercizio di una scheda.
 * 
 * @param {string} userId UID dell'utente
 * @param {string} workoutCode Codice della scheda
 * @param {string} exerciseId ID dell'esercizio
 * @param {number} kg Peso alzato in kg
 */
export async function updatePersonalLoad(
  userId: string,
  workoutCode: string,
  exerciseId: string,
  kg: number
): Promise<void> {
  const loadDocRef = doc(db, 'users', userId, 'workoutLoads', workoutCode);
  await setDoc(
    loadDocRef,
    {
      [exerciseId]: kg
    },
    { merge: true }
  );
}
