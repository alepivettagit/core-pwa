import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { BodyMeasurements, BodyMetricEntry, BodyMetricGoal } from './types';
import { sortBodyEntriesDesc } from './bodyMetricsEngine';

/**
 * Ascolta in tempo reale le rilevazioni di peso e misure dell'utente (/users/{uid}/bodyMetrics).
 */
export function subscribeBodyEntries(
  userId: string,
  callback: (entries: BodyMetricEntry[]) => void
): () => void {
  const colRef = collection(db, 'users', userId, 'bodyMetrics');

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: BodyMetricEntry[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Omit<BodyMetricEntry, 'id'>;
        items.push({
          ...data,
          id: docSnap.id,
        });
      });
      callback(sortBodyEntriesDesc(items));
    },
    (error) => {
      console.error('[PesoService] Errore ascolto rilevazioni peso:', error);
      callback([]);
    }
  );
}

/**
 * Ascolta l'obiettivo peso dell'utente (/users/{uid}/bodyMetricsConfig/goal).
 */
export function subscribeBodyGoal(
  userId: string,
  callback: (goal: BodyMetricGoal | null) => void
): () => void {
  const goalDocRef = doc(db, 'users', userId, 'bodyMetricsConfig', 'goal');

  return onSnapshot(
    goalDocRef,
    (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.data() as BodyMetricGoal);
      } else {
        callback(null);
      }
    },
    (error) => {
      console.error('[PesoService] Errore ascolto obiettivo peso:', error);
      callback(null);
    }
  );
}

function sanitizeMeasurements(raw?: BodyMeasurements): BodyMeasurements | undefined {
  if (!raw) return undefined;
  const cleaned: BodyMeasurements = {};

  if (raw.waistCm !== undefined && Number.isFinite(raw.waistCm) && raw.waistCm > 0) {
    cleaned.waistCm = raw.waistCm;
  }
  if (raw.chestCm !== undefined && Number.isFinite(raw.chestCm) && raw.chestCm > 0) {
    cleaned.chestCm = raw.chestCm;
  }
  if (raw.armCm !== undefined && Number.isFinite(raw.armCm) && raw.armCm > 0) {
    cleaned.armCm = raw.armCm;
  }
  if (raw.thighCm !== undefined && Number.isFinite(raw.thighCm) && raw.thighCm > 0) {
    cleaned.thighCm = raw.thighCm;
  }
  if (raw.bodyFatPct !== undefined && Number.isFinite(raw.bodyFatPct) && raw.bodyFatPct > 0) {
    cleaned.bodyFatPct = raw.bodyFatPct;
  }

  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/**
 * Salva o aggiorna la rilevazione per una data (1 documento canonico per dateISO).
 * Se in fase di modifica cambia la data originale, rimuove il vecchio documento.
 */
export async function saveBodyEntry(
  userId: string,
  payload: {
    dateISO: string;
    weightKg: number;
    measurements?: BodyMeasurements;
    note?: string;
  },
  previousEntryId?: string
): Promise<void> {
  const docId = payload.dateISO;
  const docRef = doc(db, 'users', userId, 'bodyMetrics', docId);

  const sanitizedMeasurements = sanitizeMeasurements(payload.measurements);
  const trimmedNote = payload.note?.trim();

  const dataToSave: Record<string, unknown> = {
    dateISO: payload.dateISO,
    weightKg: Math.round(payload.weightKg * 10) / 10,
    updatedAt: Date.now(),
  };

  if (sanitizedMeasurements) {
    dataToSave.measurements = sanitizedMeasurements;
  }
  if (trimmedNote) {
    dataToSave.note = trimmedNote;
  }

  await setDoc(docRef, dataToSave);

  if (previousEntryId && previousEntryId !== docId) {
    await deleteDoc(doc(db, 'users', userId, 'bodyMetrics', previousEntryId));
  }
}

/**
 * Elimina una rilevazione dal diario.
 */
export async function deleteBodyEntry(userId: string, entryId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'bodyMetrics', entryId));
}

/**
 * Salva o rimuove il peso obiettivo target.
 */
export async function saveBodyGoal(
  userId: string,
  targetWeightKg: number | null
): Promise<void> {
  const goalDocRef = doc(db, 'users', userId, 'bodyMetricsConfig', 'goal');
  if (targetWeightKg === null || !Number.isFinite(targetWeightKg) || targetWeightKg <= 0) {
    await deleteDoc(goalDocRef);
    return;
  }

  await setDoc(goalDocRef, {
    targetWeightKg: Math.round(targetWeightKg * 10) / 10,
    updatedAt: Date.now(),
  });
}
