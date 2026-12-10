import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  where,
  getDocs,
  onSnapshot,
  deleteField,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../../core/firebase/config';
import { AgendaCategory, AgendaEvent, EventRepeat } from './types';
import { expandEventsForRange } from './calendarEngine';

/**
 * Riferimento alla collezione agenda isolata per lo specifico utente:
 * /users/{uid}/agenda
 */
function agendaCollection(uid: string) {
  return collection(db, 'users', uid, 'agenda');
}

function agendaCategoriesDoc(uid: string) {
  return doc(db, 'users', uid, 'agendaSettings', 'categories');
}

function mergeAndExpandEvents(
  rangeEvents: AgendaEvent[],
  recurringEvents: AgendaEvent[],
  startISO: string,
  endISO: string
): AgendaEvent[] {
  const deduped = new Map<string, AgendaEvent>();
  for (const evt of rangeEvents) {
    deduped.set(evt.id, evt);
  }
  for (const evt of recurringEvents) {
    deduped.set(evt.id, evt);
  }
  return expandEventsForRange(Array.from(deduped.values()), startISO, endISO);
}

/**
 * Iscrive un listener in tempo reale agli impegni dell'intervallo settimanale visibile,
 * includendo ed espandendo le serie ricorrenti (giornaliere, settimanali, mensili, annuali).
 */
export function subscribeWeekEvents(
  uid: string,
  startISO: string,
  endISO: string,
  callback: (events: AgendaEvent[]) => void
): Unsubscribe {
  const rangeQ = query(
    agendaCollection(uid),
    where('dateISO', '>=', startISO),
    where('dateISO', '<=', endISO)
  );
  const recurringQ = query(
    agendaCollection(uid),
    where('isRecurring', '==', true)
  );

  let rangeEvents: AgendaEvent[] = [];
  let recurringEvents: AgendaEvent[] = [];
  let hasRange = false;
  let hasRecurring = false;

  const emitIfReady = () => {
    if (!hasRange || !hasRecurring) return;
    callback(mergeAndExpandEvents(rangeEvents, recurringEvents, startISO, endISO));
  };

  const unsubRange = onSnapshot(
    rangeQ,
    (snapshot) => {
      rangeEvents = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AgendaEvent, 'id'>),
      }));
      hasRange = true;
      emitIfReady();
    },
    (error) => {
      console.error('Errore listener agenda settimanale:', error);
      hasRange = true;
      emitIfReady();
    }
  );

  const unsubRecurring = onSnapshot(
    recurringQ,
    (snapshot) => {
      recurringEvents = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AgendaEvent, 'id'>),
      }));
      hasRecurring = true;
      emitIfReady();
    },
    (error) => {
      console.error('Errore listener impegni ricorrenti:', error);
      hasRecurring = true;
      emitIfReady();
    }
  );

  return () => {
    unsubRange();
    unsubRecurring();
  };
}

/**
 * Recupera gli impegni in un intervallo di date [startISO, endISO] incluse le ricorrenze.
 */
export async function fetchEventsByDateRange(
  uid: string,
  startISO: string,
  endISO: string
): Promise<AgendaEvent[]> {
  const rangeQ = query(
    agendaCollection(uid),
    where('dateISO', '>=', startISO),
    where('dateISO', '<=', endISO)
  );
  const recurringQ = query(
    agendaCollection(uid),
    where('isRecurring', '==', true)
  );

  const [rangeSnap, recurringSnap] = await Promise.all([
    getDocs(rangeQ),
    getDocs(recurringQ),
  ]);

  const rangeEvents = rangeSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AgendaEvent, 'id'>),
  }));
  const recurringEvents = recurringSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<AgendaEvent, 'id'>),
  }));

  return mergeAndExpandEvents(rangeEvents, recurringEvents, startISO, endISO);
}

/**
 * Salva o aggiorna un impegno dell'agenda su Firestore.
 */
export async function saveAgendaEvent(
  uid: string,
  event: Omit<AgendaEvent, 'id'>,
  id?: string
): Promise<string> {
  const ref = id ? doc(db, 'users', uid, 'agenda', id) : doc(agendaCollection(uid));
  const repeat: EventRepeat = event.repeat ?? 'once';
  const isRecurring = repeat !== 'once';

  const payload: Record<string, unknown> = {
    dateISO: event.originDateISO ?? event.dateISO,
    slot: event.slot,
    title: event.title.trim().slice(0, 140),
    repeat,
    isRecurring,
    updatedAt: Date.now(),
  };

  if (event.time && event.time.trim()) {
    payload.time = event.time.trim();
  } else if (id) {
    payload.time = deleteField();
  }

  if (event.categoryId && event.categoryId.trim()) {
    payload.categoryId = event.categoryId.trim();
  } else if (id) {
    payload.categoryId = deleteField();
  }

  if (event.notifyEnabled) {
    const lead = Number(event.notifyMinutesBefore ?? 15);
    payload.notifyEnabled = true;
    payload.notifyMinutesBefore = Number.isFinite(lead) && lead >= 0 ? Math.round(lead) : 15;
  } else if (id) {
    payload.notifyEnabled = deleteField();
    payload.notifyMinutesBefore = deleteField();
  }

  await setDoc(ref, payload, { merge: true });
  return ref.id;
}

/**
 * Elimina definitivamente un impegno dell'agenda.
 */
export async function deleteAgendaEvent(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'agenda', id));
}

/**
 * Iscrive un listener in tempo reale alle categorie personalizzate dell'agenda.
 * Parte vuoto se l'utente non ha ancora creato categorie.
 */
export function subscribeAgendaCategories(
  uid: string,
  callback: (categories: AgendaCategory[]) => void
): Unsubscribe {
  return onSnapshot(
    agendaCategoriesDoc(uid),
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (Array.isArray(data.list)) {
          const valid = (data.list as AgendaCategory[]).filter(
            (c) => c && typeof c.id === 'string' && typeof c.name === 'string' && typeof c.color === 'string'
          );
          callback(valid);
          return;
        }
      }
      callback([]);
    },
    (error) => {
      console.error('Errore listener categorie agenda:', error);
      callback([]);
    }
  );
}

/**
 * Salva l'elenco delle categorie personalizzate dell'agenda dell'utente.
 */
export async function saveAgendaCategories(
  uid: string,
  categories: AgendaCategory[]
): Promise<void> {
  await setDoc(agendaCategoriesDoc(uid), { list: categories, updatedAt: Date.now() }, { merge: true });
}

export {
  sortEventsByTime,
  sortEventsChronologically,
  expandEventsForRange,
} from './calendarEngine';
