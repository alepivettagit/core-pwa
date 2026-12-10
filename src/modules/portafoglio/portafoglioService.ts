import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  where,
  getDocs,
  writeBatch,
  onSnapshot,
  deleteField,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { Account, Transaction, CategoryConfig } from './types';

function accountsCollection(uid: string) {
  return collection(db, 'users', uid, 'accounts');
}

function transactionsCollection(uid: string) {
  return collection(db, 'users', uid, 'transactions');
}

function categoriesDoc(uid: string) {
  return doc(db, 'users', uid, 'settings', 'categories');
}

/**
 * Iscrive un listener in tempo reale alla lista dei conti dell'utente.
 */
export function subscribeAccounts(
  uid: string,
  callback: (accounts: Account[]) => void
): Unsubscribe {
  const q = query(accountsCollection(uid), orderBy('createdAt', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const accounts: Account[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Account, 'id'>),
      }));
      callback(accounts);
    },
    (error) => {
      console.error('Errore listener conti:', error);
    }
  );
}

/**
 * Salva o aggiorna un conto.
 */
export async function saveAccount(
  uid: string,
  account: Omit<Account, 'id' | 'createdAt'>,
  id?: string
): Promise<string> {
  const ref = id ? doc(db, 'users', uid, 'accounts', id) : doc(accountsCollection(uid));
  const payload: Record<string, any> = {
    name: account.name.trim(),
    initialBalanceCents: account.initialBalanceCents,
  };

  if (!id) {
    payload.createdAt = Date.now();
  } else {
    payload.updatedAt = Date.now();
  }

  if (account.type) {
    payload.type = account.type;
  }

  await setDoc(ref, payload, { merge: true });
  return ref.id;
}

/**
 * Elimina definitivamente un conto e tutte le relative transazioni collegate (incluse destinazioni trasferimenti).
 */
export async function deleteAccountAndTransactions(uid: string, accountId: string): Promise<void> {
  // 1. Query di tutte le transazioni collegate a questo conto come sorgente o destinazione
  const [fromSnap, toSnap] = await Promise.all([
    getDocs(query(transactionsCollection(uid), where('accountId', '==', accountId))),
    getDocs(query(transactionsCollection(uid), where('transferToAccountId', '==', accountId))),
  ]);

  const refsToDelete = new Map<string, (typeof fromSnap.docs)[number]['ref']>();
  fromSnap.docs.forEach((d) => refsToDelete.set(d.id, d.ref));
  toSnap.docs.forEach((d) => refsToDelete.set(d.id, d.ref));

  const allRefs = Array.from(refsToDelete.values());
  if (allRefs.length > 0) {
    const CHUNK_SIZE = 450;
    for (let i = 0; i < allRefs.length; i += CHUNK_SIZE) {
      const chunk = allRefs.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((ref) => {
        batch.delete(ref);
      });
      await batch.commit();
    }
  }

  // 2. Elimina il conto solo dopo la pulizia delle transazioni collegate
  await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
}

/**
 * Iscrive un listener in tempo reale alle transazioni dell'utente, ordinate per data decrescente.
 */
export function subscribeTransactions(
  uid: string,
  callback: (transactions: Transaction[]) => void
): Unsubscribe {
  const q = query(transactionsCollection(uid), orderBy('date', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const transactions: Transaction[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Transaction, 'id'>),
      }));
      callback(transactions);
    },
    (error) => {
      console.error('Errore listener transazioni:', error);
    }
  );
}

/**
 * Salva o aggiorna una transazione.
 * Igienizza il payload escludendo rigorosamente chiavi undefined che manderebbero in crash Firestore.
 */
export async function saveTransaction(
  uid: string,
  transaction: Omit<Transaction, 'id' | 'createdAt'> & { createdAt?: number },
  id?: string
): Promise<string> {
  const ref = id ? doc(db, 'users', uid, 'transactions', id) : doc(transactionsCollection(uid));
  const payload: Record<string, any> = {
    accountId: transaction.accountId,
    type: transaction.type,
    amountCents: transaction.amountCents,
    category: transaction.category.trim(),
    date: transaction.date,
  };

  if (!id) {
    payload.createdAt = Date.now();
  } else if (transaction.createdAt) {
    payload.createdAt = transaction.createdAt;
  } else {
    payload.updatedAt = Date.now();
  }

  if (transaction.title && transaction.title.trim()) {
    payload.title = transaction.title.trim();
  } else if (id) {
    payload.title = deleteField();
  }

  if (transaction.note && transaction.note.trim()) {
    payload.note = transaction.note.trim();
  } else if (id) {
    payload.note = deleteField();
  }

  if (transaction.transferToAccountId) {
    payload.transferToAccountId = transaction.transferToAccountId;
  } else if (id) {
    payload.transferToAccountId = deleteField();
  }

  await setDoc(ref, payload, { merge: true });
  return ref.id;
}

/**
 * Elimina una transazione.
 */
export async function deleteTransaction(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'transactions', id));
}

/**
 * Iscrive un listener in tempo reale alle categorie personalizzate dell'utente.
 */
export function subscribeCategories(
  uid: string,
  callback: (categories: CategoryConfig[]) => void
): Unsubscribe {
  return onSnapshot(
    categoriesDoc(uid),
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (Array.isArray(data.list) && data.list.length > 0) {
          callback(data.list as CategoryConfig[]);
          return;
        }
      }
      callback([]);
    },
    (error) => {
      console.error('Errore listener categorie:', error);
    }
  );
}

/**
 * Salva l'elenco delle categorie personalizzate dell'utente.
 */
export async function saveCategories(
  uid: string,
  categories: CategoryConfig[]
): Promise<void> {
  await setDoc(categoriesDoc(uid), { list: categories, updatedAt: Date.now() }, { merge: true });
}
