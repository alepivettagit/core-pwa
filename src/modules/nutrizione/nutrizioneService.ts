import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { format } from 'date-fns';
import { db } from '../../core/firebase/config';
import { FoodAnalysisResult, FoodScanEntry } from './types';

/**
 * Ascolta in tempo reale lo storico delle scansioni cibo dell'utente (/users/{uid}/foodScans).
 */
export function subscribeFoodScans(
  userId: string,
  callback: (scans: FoodScanEntry[]) => void
): () => void {
  const colRef = collection(db, 'users', userId, 'foodScans');

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: FoodScanEntry[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Omit<FoodScanEntry, 'id'>;
        items.push({
          ...data,
          id: docSnap.id,
        });
      });
      items.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
      callback(items);
    },
    (error) => {
      console.error('[NutrizioneService] Errore ascolto scansioni cibo:', error);
      callback([]);
    }
  );
}

/**
 * Salva una nuova analisi alimentare su Firestore (senza immagini raw per mantenere leggero il DB).
 */
export async function saveFoodScan(
  userId: string,
  result: FoodAnalysisResult,
  imageCount: number
): Promise<FoodScanEntry> {
  const colRef = collection(db, 'users', userId, 'foodScans');
  const docRef = doc(colRef);
  const now = Date.now();
  const dateISO = format(new Date(now), 'yyyy-MM-dd');

  const entryData: Omit<FoodScanEntry, 'id'> = {
    name: result.name,
    ...(result.brand ? { brand: result.brand } : {}),
    servingDescription: result.servingDescription,
    kcal: result.kcal,
    ...(result.kcalPer100g !== undefined ? { kcalPer100g: result.kcalPer100g } : {}),
    healthScore: result.healthScore,
    confidence: result.confidence,
    macros: result.macros,
    verdict: result.verdict,
    pros: result.pros,
    cons: result.cons,
    dateISO,
    imageCount,
    createdAt: now,
  };

  await setDoc(docRef, entryData);

  return {
    id: docRef.id,
    ...entryData,
  };
}

/**
 * Elimina una scansione dallo storico dell'utente.
 */
export async function deleteFoodScan(userId: string, scanId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'foodScans', scanId));
}
