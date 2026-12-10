import { SharedList } from './types';

/**
 * Ordina le liste dalla più recente alla meno recente lato client,
 * evitando la dipendenza da indici composti Firestore su array-contains + orderBy.
 */
export function sortListsByCreatedAtDesc(lists: SharedList[]): SharedList[] {
  return [...lists].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/**
 * Inserisce o aggiorna una lista evitando duplicati e mantenendo l'ordine decrescente per data di creazione.
 */
export function upsertListInCollection(
  lists: SharedList[],
  incoming: SharedList
): SharedList[] {
  const withoutExisting = lists.filter((l) => l.code !== incoming.code);
  return sortListsByCreatedAtDesc([incoming, ...withoutExisting]);
}

/**
 * Rimuove una lista dalla collezione locale identificandola per codice.
 */
export function removeListFromCollection(
  lists: SharedList[],
  code: string
): SharedList[] {
  return lists.filter((l) => l.code !== code);
}
