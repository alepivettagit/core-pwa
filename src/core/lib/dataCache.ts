import { SharedList, ListItem } from '../../modules/liste/types';
import { AgendaCategory, AgendaEvent } from '../../modules/impegni/types';
import { Account, Transaction, CategoryConfig } from '../../modules/portafoglio/types';
import { WorkoutRoutine } from '../../modules/palestra/types';
import { BodyMetricEntry, BodyMetricGoal } from '../../modules/peso/types';
import { FoodScanEntry } from '../../modules/nutrizione/types';

interface UserCacheEntry {
  lists?: SharedList[];
  listItems: Record<string, ListItem[]>;
  agendaEvents: Record<string, AgendaEvent[]>;
  agendaCategories?: AgendaCategory[];
  accounts?: Account[];
  transactions?: Transaction[];
  categories?: CategoryConfig[];
  workouts?: WorkoutRoutine[];
  bodyEntries?: BodyMetricEntry[];
  bodyGoal?: BodyMetricGoal | null;
  foodScans?: FoodScanEntry[];
}

const cacheStore = new Map<string, UserCacheEntry>();

function getEntry(uid: string): UserCacheEntry | undefined {
  return cacheStore.get(uid);
}

function getOrCreateEntry(uid: string): UserCacheEntry {
  let entry = cacheStore.get(uid);
  if (!entry) {
    entry = {
      listItems: {},
      agendaEvents: {},
    };
    cacheStore.set(uid, entry);
  }
  return entry;
}

/**
 * Cache in memoria isolata per UID utente.
 * Elimina i flash di stato vuoto ("Nessuna lista attiva", saldo 0€, skeleton)
 * durante la navigazione tra schede, mantenendo al frame 0 l'ultimo stato sincronizzato.
 */
export const dataCache = {
  // --- LISTE ---
  hasLists(uid: string): boolean {
    return getEntry(uid)?.lists !== undefined;
  },
  getLists(uid: string): SharedList[] | undefined {
    return getEntry(uid)?.lists;
  },
  setLists(uid: string, lists: SharedList[]): void {
    getOrCreateEntry(uid).lists = lists;
  },

  hasListItems(uid: string, listCode: string): boolean {
    return getEntry(uid)?.listItems[listCode] !== undefined;
  },
  getListItems(uid: string, listCode: string): ListItem[] | undefined {
    return getEntry(uid)?.listItems[listCode];
  },
  setListItems(uid: string, listCode: string, items: ListItem[]): void {
    getOrCreateEntry(uid).listItems[listCode] = items;
  },

  // --- IMPEGNI ---
  hasAgendaEvents(uid: string, rangeKey: string): boolean {
    return getEntry(uid)?.agendaEvents[rangeKey] !== undefined;
  },
  getAgendaEvents(uid: string, rangeKey: string): AgendaEvent[] | undefined {
    return getEntry(uid)?.agendaEvents[rangeKey];
  },
  setAgendaEvents(uid: string, rangeKey: string, events: AgendaEvent[]): void {
    getOrCreateEntry(uid).agendaEvents[rangeKey] = events;
  },
  hasAgendaCategories(uid: string): boolean {
    return getEntry(uid)?.agendaCategories !== undefined;
  },
  getAgendaCategories(uid: string): AgendaCategory[] | undefined {
    return getEntry(uid)?.agendaCategories;
  },
  setAgendaCategories(uid: string, categories: AgendaCategory[]): void {
    getOrCreateEntry(uid).agendaCategories = categories;
  },

  // --- PORTAFOGLIO ---
  hasAccounts(uid: string): boolean {
    return getEntry(uid)?.accounts !== undefined;
  },
  getAccounts(uid: string): Account[] | undefined {
    return getEntry(uid)?.accounts;
  },
  setAccounts(uid: string, accounts: Account[]): void {
    getOrCreateEntry(uid).accounts = accounts;
  },

  hasTransactions(uid: string): boolean {
    return getEntry(uid)?.transactions !== undefined;
  },
  getTransactions(uid: string): Transaction[] | undefined {
    return getEntry(uid)?.transactions;
  },
  setTransactions(uid: string, transactions: Transaction[]): void {
    getOrCreateEntry(uid).transactions = transactions;
  },

  hasCategories(uid: string): boolean {
    return getEntry(uid)?.categories !== undefined;
  },
  getCategories(uid: string): CategoryConfig[] | undefined {
    return getEntry(uid)?.categories;
  },
  setCategories(uid: string, categories: CategoryConfig[]): void {
    getOrCreateEntry(uid).categories = categories;
  },

  // --- PALESTRA ---
  hasWorkouts(uid: string): boolean {
    return getEntry(uid)?.workouts !== undefined;
  },
  getWorkouts(uid: string): WorkoutRoutine[] | undefined {
    return getEntry(uid)?.workouts;
  },
  setWorkouts(uid: string, workouts: WorkoutRoutine[]): void {
    getOrCreateEntry(uid).workouts = workouts;
  },

  // --- PESO & PROGRESSI ---
  hasBodyEntries(uid: string): boolean {
    return getEntry(uid)?.bodyEntries !== undefined;
  },
  getBodyEntries(uid: string): BodyMetricEntry[] | undefined {
    return getEntry(uid)?.bodyEntries;
  },
  setBodyEntries(uid: string, entries: BodyMetricEntry[]): void {
    getOrCreateEntry(uid).bodyEntries = entries;
  },

  hasBodyGoal(uid: string): boolean {
    return getEntry(uid)?.bodyGoal !== undefined;
  },
  getBodyGoal(uid: string): BodyMetricGoal | null | undefined {
    return getEntry(uid)?.bodyGoal;
  },
  setBodyGoal(uid: string, goal: BodyMetricGoal | null): void {
    getOrCreateEntry(uid).bodyGoal = goal;
  },

  // --- NUTRIZIONE / SCANNER CIBO ---
  hasFoodScans(uid: string): boolean {
    return getEntry(uid)?.foodScans !== undefined;
  },
  getFoodScans(uid: string): FoodScanEntry[] | undefined {
    return getEntry(uid)?.foodScans;
  },
  setFoodScans(uid: string, scans: FoodScanEntry[]): void {
    getOrCreateEntry(uid).foodScans = scans;
  },
};

/**
 * Svuota la cache in memoria (al logout o cambio utente).
 */
export function clearDataCache(uid?: string): void {
  if (uid) {
    cacheStore.delete(uid);
  } else {
    cacheStore.clear();
  }
}
