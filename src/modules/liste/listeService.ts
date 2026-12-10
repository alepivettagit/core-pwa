import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  arrayUnion,
  arrayRemove,
  deleteField,
  writeBatch,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { SharedList, ListItem, YoutubeMeta } from './types';
import { sortListsByCreatedAtDesc } from './listeStateHelpers';
import { generateShareCode, normalizeShareCode, isValidShareCode } from '../../core/lib/shareCode';

function listsCollection() {
  return collection(db, 'lists');
}

function itemsCollection(listCode: string) {
  return collection(db, 'lists', listCode, 'items');
}

/**
 * Crea una nuova lista condivisa generando un codice a 6 caratteri privo di ambiguità visiva.
 * Restituisce l'oggetto `SharedList` completo per consentire l'aggiornamento immediato in UI.
 */
export async function createSharedList(
  name: string,
  uid: string,
  nickname: string
): Promise<SharedList> {
  const code = generateShareCode();
  const ref = doc(db, 'lists', code);

  const payload: SharedList = {
    code,
    name: name.trim(),
    createdBy: uid,
    members: [uid],
    memberInfo: {
      [uid]: { nickname: nickname.trim() || 'Utente' },
    },
    createdAt: Date.now(),
  };

  await setDoc(ref, payload);

  // Aggiungi il codice alle liste a cui l'utente partecipa nel suo profilo
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    joinedLists: arrayUnion(code),
  });

  return payload;
}

/**
 * Entra in una lista esistente tramite codice a 6 caratteri.
 * Restituisce la lista aggiornata per renderla subito visibile senza attendere il ricaricamento.
 */
export async function joinSharedList(
  inputCode: string,
  uid: string,
  nickname: string
): Promise<SharedList> {
  const code = normalizeShareCode(inputCode);
  if (!isValidShareCode(code)) {
    throw new Error('Codice non valido: deve essere di 6 caratteri alfanumerici.');
  }

  const listRef = doc(db, 'lists', code);
  const cleanNick = nickname.trim() || 'Utente';

  try {
    await updateDoc(listRef, {
      members: arrayUnion(uid),
      [`memberInfo.${uid}`]: { nickname: cleanNick },
    });

    // Salva il codice nel profilo dell'utente
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      joinedLists: arrayUnion(code),
    });

    const snap = await getDoc(listRef);
    if (snap.exists()) {
      return snap.data() as SharedList;
    }

    return {
      code,
      name: `Lista ${code}`,
      createdBy: '',
      members: [uid],
      memberInfo: { [uid]: { nickname: cleanNick } },
      createdAt: Date.now(),
    };
  } catch (error) {
    console.error('Errore joinSharedList:', error);
    throw new Error('Codice non valido o lista inesistente.');
  }
}

/**
 * Rimuove se stessi da una lista condivisa (uscita dalla lista).
 */
export async function leaveSharedList(code: string, uid: string): Promise<void> {
  const listRef = doc(db, 'lists', code);

  await updateDoc(listRef, {
    members: arrayRemove(uid),
    [`memberInfo.${uid}`]: deleteField(),
  });

  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    joinedLists: arrayRemove(code),
  });
}

/**
 * Elimina definitivamente una lista e tutti i suoi elementi (operazione riservata al creatore).
 */
export async function deleteSharedList(code: string, uid: string): Promise<void> {
  // Elimina prima la sottocollezione items in batch (mentre /lists/{code} esiste ancora per le rules)
  const itemsSnap = await getDocs(itemsCollection(code));
  if (!itemsSnap.empty) {
    for (let i = 0; i < itemsSnap.docs.length; i += BATCH_CHUNK_SIZE) {
      const chunk = itemsSnap.docs.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const itemDoc of chunk) {
        batch.delete(itemDoc.ref);
      }
      await batch.commit();
    }
  }

  await deleteDoc(doc(db, 'lists', code));

  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    joinedLists: arrayRemove(code),
  });
}

/**
 * Recupera manualmente le liste dell'utente (usato per sincronizzare al ritorno dal background).
 */
export async function fetchUserLists(uid: string): Promise<SharedList[]> {
  const q = query(listsCollection(), where('members', 'array-contains', uid));
  const snapshot = await getDocs(q);
  const lists: SharedList[] = snapshot.docs.map((d) => d.data() as SharedList);
  return sortListsByCreatedAtDesc(lists);
}

/**
 * Iscrive un listener in tempo reale a tutte le liste in cui l'utente è registrato come membro.
 * L'ordinamento per createdAt avviene lato client per evitare ritardi o blocchi da indice composto in cache locale.
 */
export function subscribeUserLists(
  uid: string,
  callback: (lists: SharedList[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const q = query(listsCollection(), where('members', 'array-contains', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const lists: SharedList[] = snapshot.docs.map((d) => d.data() as SharedList);
      callback(sortListsByCreatedAtDesc(lists));
    },
    (err) => {
      console.error('Errore listener liste utente:', err);
      onError?.(err);
    }
  );
}

/**
 * Recupera manualmente gli elementi di una lista (/lists/{code}/items).
 */
export async function fetchListItems(code: string): Promise<ListItem[]> {
  const q = query(itemsCollection(code), orderBy('createdAt', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ListItem, 'id'>),
  }));
}

/**
 * Iscrive un listener in tempo reale agli elementi della sottocollezione /lists/{code}/items.
 */
export function subscribeListItems(
  code: string,
  callback: (items: ListItem[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const q = query(itemsCollection(code), orderBy('createdAt', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ListItem[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ListItem, 'id'>),
      }));
      callback(items);
    },
    (err) => {
      console.error('Errore listener elementi lista:', err);
      onError?.(err);
    }
  );
}

/**
 * Aggiunge un elemento alla lista, includendo opzionalmente i metadati YouTube estratti.
 */
export async function addListItem(
  code: string,
  text: string,
  note: string | undefined,
  addedBy: string,
  youtube?: YoutubeMeta
): Promise<string> {
  const ref = doc(itemsCollection(code));
  const payload: Record<string, unknown> = {
    text: text.trim().slice(0, 500),
    checked: false,
    addedBy,
    createdAt: Date.now(),
    deleted: false,
  };

  const cleanNote = note && note.trim();
  if (cleanNote) {
    payload.note = cleanNote.slice(0, 500);
  }

  if (youtube?.videoId) {
    payload.youtube = {
      videoId: youtube.videoId,
      ...(youtube.title ? { title: youtube.title } : {}),
      ...(youtube.durationSeconds ? { durationSeconds: youtube.durationSeconds } : {}),
    };
  }

  await setDoc(ref, payload);
  return ref.id;
}

/**
 * Aggiorna i metadati YouTube su una voce esistente della lista (per cache condivisa istantanea).
 */
export async function updateListItemYoutubeMeta(
  code: string,
  itemId: string,
  youtube: YoutubeMeta
): Promise<void> {
  if (!code || !itemId || !youtube.videoId) return;
  const ref = doc(db, 'lists', code, 'items', itemId);
  await updateDoc(ref, {
    youtube: {
      videoId: youtube.videoId,
      ...(youtube.title ? { title: youtube.title } : {}),
      ...(youtube.durationSeconds ? { durationSeconds: youtube.durationSeconds } : {}),
    },
  });
}

/**
 * Aggiorna testo e note opzionali di una voce esistente della lista (CRUD Update).
 */
export async function updateListItem(
  code: string,
  itemId: string,
  text: string,
  note?: string
): Promise<void> {
  const cleanText = text.trim().slice(0, 500);
  if (!code || !itemId || !cleanText) return;

  const ref = doc(db, 'lists', code, 'items', itemId);
  const cleanNote = note?.trim();

  await updateDoc(ref, {
    text: cleanText,
    note: cleanNote ? cleanNote.slice(0, 500) : deleteField(),
  });
}

/**
 * Inverte o aggiorna lo stato di spunta di un elemento.
 */
export async function toggleItemChecked(
  code: string,
  itemId: string,
  checked: boolean
): Promise<void> {
  const ref = doc(db, 'lists', code, 'items', itemId);
  await updateDoc(ref, {
    checked,
    checkedAt: checked ? Date.now() : null,
  });
}

/**
 * Cancellazione morbida (soft-delete) per consentire l'annullamento con la snackbar Undo.
 */
export async function softDeleteItem(code: string, itemId: string): Promise<void> {
  const ref = doc(db, 'lists', code, 'items', itemId);
  await updateDoc(ref, {
    deleted: true,
  });
}

/**
 * Ripristina un elemento cancellato tramite soft-delete.
 */
export async function restoreItem(code: string, itemId: string): Promise<void> {
  const ref = doc(db, 'lists', code, 'items', itemId);
  await updateDoc(ref, {
    deleted: false,
  });
}

const BATCH_CHUNK_SIZE = 450;

async function commitUpdatesInChunks(
  code: string,
  items: ListItem[],
  data: Record<string, unknown>
): Promise<void> {
  if (items.length === 0) return;

  for (let i = 0; i < items.length; i += BATCH_CHUNK_SIZE) {
    const chunk = items.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const ref = doc(db, 'lists', code, 'items', item.id);
      batch.update(ref, data);
    }
    await batch.commit();
  }
}

/**
 * Deseleziona tutti gli elementi della lista (ripristina per checklist ricorrenti).
 */
export async function uncheckAllItems(code: string, items: ListItem[]): Promise<void> {
  const checkedItems = items.filter((i) => i.checked && !i.deleted);
  await commitUpdatesInChunks(code, checkedItems, { checked: false, checkedAt: null });
}

/**
 * Rimuove tutti gli elementi completati con soft-delete.
 */
export async function softDeleteCompletedItems(code: string, items: ListItem[]): Promise<void> {
  const completed = items.filter((i) => i.checked && !i.deleted);
  await commitUpdatesInChunks(code, completed, { deleted: true });
}

/**
 * Formatta la lista come testo pronto per essere copiato o condiviso su WhatsApp.
 */
export function formatListAsText(listName: string, items: ListItem[]): string {
  const activeItems = items.filter((i) => !i.deleted);
  const pending = activeItems.filter((i) => !i.checked);
  const completed = activeItems.filter((i) => i.checked);

  let text = `📋 *${listName.toUpperCase()}*\n\n`;

  if (pending.length > 0) {
    text += `*Da fare / Da comprare:*\n`;
    pending.forEach((i) => {
      text += `▫️ ${i.text}${i.note ? ` (${i.note})` : ''}\n`;
    });
    text += '\n';
  }

  if (completed.length > 0) {
    text += `*Completati:*\n`;
    completed.forEach((i) => {
      text += `✓ ~${i.text}~\n`;
    });
  }

  return text.trim();
}
