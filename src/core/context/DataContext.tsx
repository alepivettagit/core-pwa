import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { useAuth } from './AuthContext';
import { dataCache } from '../lib/dataCache';
import { fetchUserLists, fetchListItems, subscribeUserLists, subscribeListItems } from '../../modules/liste/listeService';
import { removeListFromCollection, upsertListInCollection } from '../../modules/liste/listeStateHelpers';
import { SharedList, ListItem } from '../../modules/liste/types';
import { subscribeWeekEvents, subscribeAgendaCategories } from '../../modules/impegni/impegniService';
import { getWeekDays } from '../../modules/impegni/calendarEngine';
import { AgendaCategory, AgendaEvent } from '../../modules/impegni/types';
import {
  subscribeAccounts,
  subscribeTransactions,
  subscribeCategories,
} from '../../modules/portafoglio/portafoglioService';
import { Account, Transaction, CategoryConfig, PRESET_CATEGORIES } from '../../modules/portafoglio/types';
import { subscribeUserWorkouts } from '../../modules/palestra/palestraService';
import { WorkoutRoutine } from '../../modules/palestra/types';
import { subscribeBodyEntries, subscribeBodyGoal } from '../../modules/peso/pesoService';
import { BodyMetricEntry, BodyMetricGoal } from '../../modules/peso/types';
import { subscribeFoodScans } from '../../modules/nutrizione/nutrizioneService';
import { FoodScanEntry } from '../../modules/nutrizione/types';

interface DataContextValue {
  // Liste
  lists: SharedList[];
  listsLoaded: boolean;
  pinnedList: SharedList | undefined;
  pinnedItems: ListItem[];
  pinnedItemsLoaded: boolean;
  upsertListOptimistic: (list: SharedList) => void;
  removeListOptimistic: (code: string) => void;

  // Portafoglio
  accounts: Account[];
  accountsLoaded: boolean;
  transactions: Transaction[];
  transactionsLoaded: boolean;
  categories: CategoryConfig[];
  setCategoriesOptimistic: (cats: CategoryConfig[]) => void;

  // Palestra / Benessere
  workouts: WorkoutRoutine[];
  workoutsLoaded: boolean;
  bodyEntries: BodyMetricEntry[];
  bodyEntriesLoaded: boolean;
  bodyGoal: BodyMetricGoal | null;
  foodScans: FoodScanEntry[];
  foodScansLoaded: boolean;

  // Impegni settimana corrente & categorie
  currentWeekEvents: AgendaEvent[];
  currentWeekLoaded: boolean;
  currentWeekRangeKey: string;
  agendaCategories: AgendaCategory[];
  setAgendaCategoriesOptimistic: (cats: AgendaCategory[]) => void;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

/**
 * Provider dati persistente montato in AppLayout:
 * mantiene attive le sottoscrizioni Firestore tra i cambi di scheda
 * eliminando ricaricamenti e flash di stato vuoto (es. saldo 0€, liste/schede vuote).
 */
export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, profile, enabledModules, aiFeatures, benessereFeatures } = useAuth();
  const uid = user?.uid || '';

  const hasListe = enabledModules.includes('liste');
  const hasImpegni = enabledModules.includes('impegni');
  const hasPortafoglio = enabledModules.includes('portafoglio');
  const hasPalestra = enabledModules.includes('palestra');
  const hasWorkoutsSection = hasPalestra && benessereFeatures.workouts;
  const hasWeightSection = hasPalestra && benessereFeatures.weight;
  const hasFoodScanner = hasPalestra && aiFeatures.foodScanner;

  // Giorno corrente aggiornato automaticamente allo scoccare della mezzanotte / rientro in primo piano
  const [todayISO, setTodayISO] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));

  useEffect(() => {
    const syncDay = () => {
      const next = format(new Date(), 'yyyy-MM-dd');
      setTodayISO((prev) => (prev === next ? prev : next));
    };

    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const midnightTimer = window.setTimeout(syncDay, msUntilMidnight);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDay();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearTimeout(midnightTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [todayISO]);

  // Settimana corrente per gli impegni
  const { startISO: curStartISO, endISO: curEndISO, rangeKey: currentWeekRangeKey } = useMemo(() => {
    const days = getWeekDays(parseISO(todayISO));
    const startISO = days[0].dateISO;
    const endISO = days[6].dateISO;
    return {
      startISO,
      endISO,
      rangeKey: `${startISO}_${endISO}`,
    };
  }, [todayISO]);

  // --- STATO LISTE ---
  const [lists, setLists] = useState<SharedList[]>(() =>
    uid ? dataCache.getLists(uid) ?? [] : []
  );
  const [listsLoaded, setListsLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasLists(uid) : false
  );

  // --- STATO PORTAFOGLIO ---
  const [accounts, setAccounts] = useState<Account[]>(() =>
    uid ? dataCache.getAccounts(uid) ?? [] : []
  );
  const [accountsLoaded, setAccountsLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasAccounts(uid) : false
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    uid ? dataCache.getTransactions(uid) ?? [] : []
  );
  const [transactionsLoaded, setTransactionsLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasTransactions(uid) : false
  );
  const [categories, setCategories] = useState<CategoryConfig[]>(() =>
    uid ? dataCache.getCategories(uid) ?? PRESET_CATEGORIES : PRESET_CATEGORIES
  );

  // --- STATO PALESTRA ---
  const [workouts, setWorkouts] = useState<WorkoutRoutine[]>(() =>
    uid ? dataCache.getWorkouts(uid) ?? [] : []
  );
  const [workoutsLoaded, setWorkoutsLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasWorkouts(uid) : false
  );

  // --- STATO PESO & PROGRESSI ---
  const [bodyEntries, setBodyEntries] = useState<BodyMetricEntry[]>(() =>
    uid ? dataCache.getBodyEntries(uid) ?? [] : []
  );
  const [bodyEntriesLoaded, setBodyEntriesLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasBodyEntries(uid) : false
  );
  const [bodyGoal, setBodyGoal] = useState<BodyMetricGoal | null>(() =>
    uid ? dataCache.getBodyGoal(uid) ?? null : null
  );
  const [foodScans, setFoodScans] = useState<FoodScanEntry[]>(() =>
    uid ? dataCache.getFoodScans(uid) ?? [] : []
  );
  const [foodScansLoaded, setFoodScansLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasFoodScans(uid) : false
  );

  // --- STATO IMPEGNI SETTIMANA CORRENTE ---
  const [currentWeekEvents, setCurrentWeekEvents] = useState<AgendaEvent[]>(() =>
    uid ? dataCache.getAgendaEvents(uid, currentWeekRangeKey) ?? [] : []
  );
  const [currentWeekLoaded, setCurrentWeekLoaded] = useState<boolean>(() =>
    uid ? dataCache.hasAgendaEvents(uid, currentWeekRangeKey) : false
  );
  const [agendaCategories, setAgendaCategories] = useState<AgendaCategory[]>(() =>
    uid ? dataCache.getAgendaCategories(uid) ?? [] : []
  );

  // 1. Sottoscrizione Liste (+ ri-sincronizzazione al rientro dal background su mobile)
  useEffect(() => {
    if (!uid || !hasListe) {
      if (!uid) {
        setLists([]);
        setListsLoaded(false);
      }
      return;
    }

    if (dataCache.hasLists(uid)) {
      setLists(dataCache.getLists(uid)!);
      setListsLoaded(true);
    }

    let lastSyncedAt = Date.now();
    const LISTS_VISIBILITY_COOLDOWN_MS = 45_000;

    const unsubscribe = subscribeUserLists(
      uid,
      (userLists) => {
        lastSyncedAt = Date.now();
        dataCache.setLists(uid, userLists);
        setLists(userLists);
        setListsLoaded(true);
      },
      () => {
        fetchUserLists(uid)
          .then((freshLists) => {
            dataCache.setLists(uid, freshLists);
            setLists(freshLists);
          })
          .catch(() => {
            // Mantiene lo stato corrente se offline o in errore
          })
          .finally(() => {
            setListsLoaded(true);
          });
      }
    );

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastSyncedAt >= LISTS_VISIBILITY_COOLDOWN_MS
      ) {
        lastSyncedAt = Date.now();
        fetchUserLists(uid)
          .then((freshLists) => {
            dataCache.setLists(uid, freshLists);
            setLists(freshLists);
            setListsLoaded(true);
          })
          .catch(() => {
            // Mantiene lo stato corrente se offline
          });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubscribe();
    };
  }, [uid, hasListe]);

  // Lista preferita / prima disponibile + suoi task per Home
  const pinnedList = useMemo(
    () => lists.find((l) => l.code === profile?.pinnedListCode) || lists[0],
    [lists, profile?.pinnedListCode]
  );

  const [pinnedItems, setPinnedItems] = useState<ListItem[]>(() =>
    uid && pinnedList ? (dataCache.getListItems(uid, pinnedList.code) ?? []).filter((i) => !i.deleted) : []
  );
  const [pinnedItemsLoaded, setPinnedItemsLoaded] = useState<boolean>(() =>
    uid && pinnedList ? dataCache.hasListItems(uid, pinnedList.code) : false
  );

  useEffect(() => {
    if (!uid || !pinnedList || !hasListe) {
      setPinnedItems([]);
      setPinnedItemsLoaded(false);
      return;
    }

    const listCode = pinnedList.code;
    let isCancelled = false;
    let resolved = false;
    let retryTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let currentUnsubscribe: (() => void) | undefined;

    if (dataCache.hasListItems(uid, listCode)) {
      setPinnedItems(dataCache.getListItems(uid, listCode)!.filter((i) => !i.deleted));
      setPinnedItemsLoaded(true);
      resolved = true;
    } else {
      setPinnedItems([]);
      setPinnedItemsLoaded(false);
    }

    const applyItems = (items: ListItem[]) => {
      if (isCancelled) return;
      resolved = true;
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      dataCache.setListItems(uid, listCode, items);
      setPinnedItems(items.filter((i) => !i.deleted));
      setPinnedItemsLoaded(true);
    };

    const startSubscription = (allowRetry: boolean) => {
      currentUnsubscribe?.();
      currentUnsubscribe = subscribeListItems(
        listCode,
        applyItems,
        () => {
          if (isCancelled) return;
          if (allowRetry) {
            retryTimer = window.setTimeout(() => {
              if (isCancelled) return;
              startSubscription(false);
              fetchListItems(listCode)
                .then(applyItems)
                .catch(() => {
                  if (!isCancelled) setPinnedItemsLoaded(true);
                });
            }, 700);
          } else {
            fetchListItems(listCode)
              .then(applyItems)
              .catch(() => {
                if (!isCancelled) setPinnedItemsLoaded(true);
              });
          }
        }
      );
    };

    startSubscription(true);

    // Fallback di sicurezza se il primo snapshot non arriva entro 2.5s (es. lista appena creata)
    if (!resolved) {
      fallbackTimer = window.setTimeout(() => {
        if (isCancelled || resolved) return;
        fetchListItems(listCode)
          .then(applyItems)
          .catch(() => {
            if (!isCancelled) setPinnedItemsLoaded(true);
          });
      }, 2500);
    }

    return () => {
      isCancelled = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      currentUnsubscribe?.();
    };
  }, [uid, pinnedList?.code, hasListe]);

  // 2. Sottoscrizione Portafoglio (Conti + Transazioni + Categorie)
  useEffect(() => {
    if (!uid || !hasPortafoglio) {
      if (!uid) {
        setAccounts([]);
        setAccountsLoaded(false);
        setTransactions([]);
        setTransactionsLoaded(false);
        setCategories(PRESET_CATEGORIES);
      }
      return;
    }

    if (dataCache.hasAccounts(uid)) {
      setAccounts(dataCache.getAccounts(uid)!);
      setAccountsLoaded(true);
    }
    if (dataCache.hasTransactions(uid)) {
      setTransactions(dataCache.getTransactions(uid)!);
      setTransactionsLoaded(true);
    }
    if (dataCache.hasCategories(uid)) {
      setCategories(dataCache.getCategories(uid)!);
    }

    const unsubAcc = subscribeAccounts(uid, (accs) => {
      dataCache.setAccounts(uid, accs);
      setAccounts(accs);
      setAccountsLoaded(true);
    });

    const unsubTx = subscribeTransactions(uid, (txs) => {
      dataCache.setTransactions(uid, txs);
      setTransactions(txs);
      setTransactionsLoaded(true);
    });

    const unsubCats = subscribeCategories(uid, (customCats) => {
      const resolved = customCats.length > 0 ? customCats : PRESET_CATEGORIES;
      dataCache.setCategories(uid, resolved);
      setCategories(resolved);
    });

    return () => {
      unsubAcc();
      unsubTx();
      unsubCats();
    };
  }, [uid, hasPortafoglio]);

  // 3. Sottoscrizione Palestra & Benessere (Schede + Peso corporeo + Scanner Cibo)
  useEffect(() => {
    if (!uid || !hasPalestra) {
      if (!uid) {
        setWorkouts([]);
        setWorkoutsLoaded(false);
        setBodyEntries([]);
        setBodyEntriesLoaded(false);
        setBodyGoal(null);
        setFoodScans([]);
        setFoodScansLoaded(false);
      }
      return;
    }

    if (hasWorkoutsSection && dataCache.hasWorkouts(uid)) {
      setWorkouts(dataCache.getWorkouts(uid)!);
      setWorkoutsLoaded(true);
    }
    if (hasWeightSection && dataCache.hasBodyEntries(uid)) {
      setBodyEntries(dataCache.getBodyEntries(uid)!);
      setBodyEntriesLoaded(true);
    }
    if (hasWeightSection && dataCache.hasBodyGoal(uid)) {
      setBodyGoal(dataCache.getBodyGoal(uid) ?? null);
    }
    if (hasFoodScanner && dataCache.hasFoodScans(uid)) {
      setFoodScans(dataCache.getFoodScans(uid)!);
      setFoodScansLoaded(true);
    }

    const unsubWorkouts = hasWorkoutsSection
      ? subscribeUserWorkouts(uid, (data) => {
          dataCache.setWorkouts(uid, data);
          setWorkouts(data);
          setWorkoutsLoaded(true);
        })
      : () => {};

    const unsubBody = hasWeightSection
      ? subscribeBodyEntries(uid, (entriesData) => {
          dataCache.setBodyEntries(uid, entriesData);
          setBodyEntries(entriesData);
          setBodyEntriesLoaded(true);
        })
      : () => {};

    const unsubGoal = hasWeightSection
      ? subscribeBodyGoal(uid, (goalData) => {
          dataCache.setBodyGoal(uid, goalData);
          setBodyGoal(goalData);
        })
      : () => {};

    const unsubFoodScans = hasFoodScanner
      ? subscribeFoodScans(uid, (scansData) => {
          dataCache.setFoodScans(uid, scansData);
          setFoodScans(scansData);
          setFoodScansLoaded(true);
        })
      : () => {};

    return () => {
      unsubWorkouts();
      unsubBody();
      unsubGoal();
      unsubFoodScans();
    };
  }, [uid, hasPalestra, hasWorkoutsSection, hasWeightSection, hasFoodScanner]);

  // 4. Sottoscrizione Impegni (Settimana Corrente)
  useEffect(() => {
    if (!uid || !hasImpegni) {
      if (!uid) {
        setCurrentWeekEvents([]);
        setCurrentWeekLoaded(false);
        setAgendaCategories([]);
      }
      return;
    }

    if (dataCache.hasAgendaEvents(uid, currentWeekRangeKey)) {
      setCurrentWeekEvents(dataCache.getAgendaEvents(uid, currentWeekRangeKey)!);
      setCurrentWeekLoaded(true);
    }
    if (dataCache.hasAgendaCategories(uid)) {
      setAgendaCategories(dataCache.getAgendaCategories(uid)!);
    }

    const unsubscribe = subscribeWeekEvents(uid, curStartISO, curEndISO, (evts) => {
      dataCache.setAgendaEvents(uid, currentWeekRangeKey, evts);
      setCurrentWeekEvents(evts);
      setCurrentWeekLoaded(true);
    });
    const unsubCategories = subscribeAgendaCategories(uid, (cats) => {
      dataCache.setAgendaCategories(uid, cats);
      setAgendaCategories(cats);
    });

    return () => {
      unsubscribe();
      unsubCategories();
    };
  }, [uid, hasImpegni, curStartISO, curEndISO, currentWeekRangeKey]);

  const setAgendaCategoriesOptimistic = useCallback(
    (cats: AgendaCategory[]) => {
      if (uid) dataCache.setAgendaCategories(uid, cats);
      setAgendaCategories(cats);
    },
    [uid]
  );

  const setCategoriesOptimistic = useCallback(
    (cats: CategoryConfig[]) => {
      if (uid) dataCache.setCategories(uid, cats);
      setCategories(cats);
    },
    [uid]
  );

  const upsertListOptimistic = useCallback(
    (incoming: SharedList) => {
      setLists((prev) => {
        const next = upsertListInCollection(prev, incoming);
        if (uid) dataCache.setLists(uid, next);
        return next;
      });
      setListsLoaded(true);
    },
    [uid]
  );

  const removeListOptimistic = useCallback(
    (code: string) => {
      setLists((prev) => {
        const next = removeListFromCollection(prev, code);
        if (uid) dataCache.setLists(uid, next);
        return next;
      });
    },
    [uid]
  );

  const value = useMemo<DataContextValue>(
    () => ({
      lists,
      listsLoaded,
      pinnedList,
      pinnedItems,
      pinnedItemsLoaded,
      upsertListOptimistic,
      removeListOptimistic,
      accounts,
      accountsLoaded,
      transactions,
      transactionsLoaded,
      categories,
      setCategoriesOptimistic,
      workouts,
      workoutsLoaded,
      bodyEntries,
      bodyEntriesLoaded,
      bodyGoal,
      foodScans,
      foodScansLoaded,
      currentWeekEvents,
      currentWeekLoaded,
      currentWeekRangeKey,
      agendaCategories,
      setAgendaCategoriesOptimistic,
    }),
    [
      lists,
      listsLoaded,
      pinnedList,
      pinnedItems,
      pinnedItemsLoaded,
      upsertListOptimistic,
      removeListOptimistic,
      accounts,
      accountsLoaded,
      transactions,
      transactionsLoaded,
      categories,
      setCategoriesOptimistic,
      workouts,
      workoutsLoaded,
      bodyEntries,
      bodyEntriesLoaded,
      bodyGoal,
      foodScans,
      foodScansLoaded,
      currentWeekEvents,
      currentWeekLoaded,
      currentWeekRangeKey,
      agendaCategories,
      setAgendaCategoriesOptimistic,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export function useAppData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useAppData deve essere utilizzato all\'interno di un DataProvider');
  }
  return ctx;
}
