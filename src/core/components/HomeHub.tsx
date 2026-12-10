import React, { Suspense, lazy, useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/DataContext';
import { sortEventsChronologically, saveAgendaEvent, saveAgendaCategories } from '../../modules/impegni/impegniService';
import { AgendaCategory, AgendaEvent } from '../../modules/impegni/types';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { saveTransaction, saveAccount, deleteAccountAndTransactions, saveCategories } from '../../modules/portafoglio/portafoglioService';
import { Transaction, TransactionType } from '../../modules/portafoglio/types';
import { useToast } from '../ui/Toast';
import { toggleItemChecked } from '../../modules/liste/listeService';
import { ListItem } from '../../modules/liste/types';
import { HomeCardConfig, HomeCardId, HomeCardSize } from '../types';
import {
  HOME_CARD_SIZES,
  HOME_CARD_SIZE_LABELS,
  addHomeCard,
  filterAvailableHomeLayout,
  getHomeCardGridClasses,
  removeHomeCard,
  reorderHomeCards,
  resizeHomeCard,
  resolveDefaultHomeLayout,
} from '../lib/homeLayout';
import { HomeCardRenderer } from './HomeCards';
import { HomeBuilderToolbar } from './HomeBuilderToolbar';
import { HomeBuilderCatalogSheet } from './HomeBuilderCatalogSheet';
import { Settings, X, Plus, GripVertical } from 'lucide-react';

const OnboardingModal = lazy(() =>
  import('./OnboardingModal').then((m) => ({ default: m.OnboardingModal }))
);
const EventEditSheet = lazy(() =>
  import('../../modules/impegni/EventEditSheet').then((m) => ({ default: m.EventEditSheet }))
);
const AddTransactionSheet = lazy(() =>
  import('../../modules/portafoglio/AddTransactionSheet').then((m) => ({ default: m.AddTransactionSheet }))
);
const AccountsSheet = lazy(() =>
  import('../../modules/portafoglio/AccountsSheet').then((m) => ({ default: m.AccountsSheet }))
);
const ManageCategoriesSheet = lazy(() =>
  import('../../modules/portafoglio/ManageCategoriesSheet').then((m) => ({ default: m.ManageCategoriesSheet }))
);
const ManageAgendaCategoriesSheet = lazy(() =>
  import('../../modules/impegni/ManageAgendaCategoriesSheet').then((m) => ({ default: m.ManageAgendaCategoriesSheet }))
);

/**
 * Dashboard "Oggi / Hub": il centro operativo di Core.
 * Supporta la Modalità Costruttore (`?builder=1`) per aggiungere, rimuovere,
 * ridimensionare (1×1, 2×1, 1×2, 2×2) e riordinare le card della Home.
 */
export const HomeHub: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile, enabledModules, aiFeatures, benessereFeatures, updateHomeLayout } = useAuth();
  const { showToast } = useToast();
  const showOnboarding = profile && profile.enabledModules && profile.enabledModules.length === 0;

  const isBuilderMode = searchParams.get('builder') === '1';

  const today = new Date();
  const todayISO = format(today, 'yyyy-MM-dd');
  const currentHour = today.getHours();
  const greeting =
    currentHour < 12
      ? 'Buongiorno'
      : currentHour < 18
      ? 'Buon pomeriggio'
      : 'Buonasera';
  const formattedDate = useMemo(
    () => format(new Date(`${todayISO}T12:00:00`), 'EEEE d MMMM yyyy', { locale: it }),
    [todayISO]
  );

  // Dati globali sincronizzati in tempo reale dal DataProvider persistente
  const {
    accounts,
    accountsLoaded,
    transactions,
    categories,
    setCategoriesOptimistic,
    pinnedList,
    pinnedItems,
    currentWeekEvents,
    agendaCategories,
    setAgendaCategoriesOptimistic,
  } = useAppData();

  const todayEvents = useMemo(
    () => sortEventsChronologically(currentWeekEvents.filter((e) => e.dateISO === todayISO)),
    [currentWeekEvents, todayISO]
  );

  // Layout attivo della Home (dal profilo utente o predefinito dai moduli attivi)
  const savedLayout = useMemo(
    () =>
      filterAvailableHomeLayout(
        profile?.homeLayout,
        enabledModules,
        aiFeatures,
        benessereFeatures
      ),
    [profile?.homeLayout, enabledModules, aiFeatures, benessereFeatures]
  );

  // Bozza modificabile in Modalità Costruttore
  const [draftLayout, setDraftLayout] = useState<HomeCardConfig[]>(savedLayout);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ index: number; startX: number; startY: number } | null>(null);

  useEffect(() => {
    if (isBuilderMode) {
      setDraftLayout(savedLayout);
    }
  }, [isBuilderMode, savedLayout]);

  const activeLayout = isBuilderMode ? draftLayout : savedLayout;

  const handleSaveAndExitBuilder = async () => {
    setIsSavingLayout(true);
    try {
      await updateHomeLayout(draftLayout);
      showToast({ message: 'Layout Home salvato', type: 'success' });
      const next = new URLSearchParams(searchParams);
      next.delete('builder');
      setSearchParams(next, { replace: true });
    } catch {
      showToast({ message: 'Errore durante il salvataggio del layout.', type: 'danger' });
    } finally {
      setIsSavingLayout(false);
    }
  };

  const handleResetDefaultLayout = () => {
    const defaults = resolveDefaultHomeLayout(enabledModules, aiFeatures, benessereFeatures);
    setDraftLayout(defaults);
    showToast({ message: 'Layout predefinito ripristinato (premi ✓ per salvare)', type: 'info' });
  };

  // Modal rapido transazione, categorie e creazione primo conto
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [addTxType, setAddTxType] = useState<TransactionType>('expense');
  const [isAccountsOpen, setIsAccountsOpen] = useState(false);
  const [openTxAfterAccountCreate, setOpenTxAfterAccountCreate] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const [returnToAddTx, setReturnToAddTx] = useState(false);
  const [isAgendaCategoriesOpen, setIsAgendaCategoriesOpen] = useState(false);

  const activeAccounts = useMemo(() => accounts.filter((a) => !a.archived), [accounts]);
  const defaultAccountId = useMemo(() => {
    try {
      const savedId = localStorage.getItem('core_portafoglio_selected_acc');
      if (savedId && activeAccounts.some((a) => a.id === savedId)) {
        return savedId;
      }
    } catch {
      // Ignora errori storage
    }
    return activeAccounts[0]?.id;
  }, [activeAccounts]);

  const handleQuickTransactionClick = (txType: TransactionType) => {
    setAddTxType(txType);
    if (accountsLoaded && activeAccounts.length === 0) {
      setOpenTxAfterAccountCreate(true);
      setIsAccountsOpen(true);
      showToast({
        message: 'Crea prima un conto per registrare spese ed entrate.',
        type: 'info',
      });
      return;
    }
    setIsAddTxOpen(true);
  };

  const handleSaveTransaction = async (txData: Omit<Transaction, 'id' | 'createdAt'>) => {
    if (!user) return;
    await saveTransaction(user.uid, txData);
  };

  useEffect(() => {
    const quick = searchParams.get('quick');
    if (quick !== 'income' && quick !== 'expense') return;
    if (!accountsLoaded) return;

    setAddTxType(quick);
    if (activeAccounts.length === 0) {
      setOpenTxAfterAccountCreate(true);
      setIsAccountsOpen(true);
    } else {
      setIsAddTxOpen(true);
    }

    const next = new URLSearchParams(searchParams);
    next.delete('quick');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, accountsLoaded, activeAccounts.length]);

  // Modal rapido impegno
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);

  const handleSaveAgendaEvent = async (eventData: Omit<AgendaEvent, 'id'>, id?: string) => {
    if (!user) return;
    await saveAgendaEvent(user.uid, eventData, id);
  };

  const handleToggleItemCheck = async (e: React.MouseEvent, item: ListItem) => {
    e.stopPropagation();
    if (!pinnedList) return;
    await toggleItemChecked(pinnedList.code, item.id, !item.checked);
  };

  const uncompletedItems = useMemo(
    () => pinnedItems.filter((i) => !i.checked),
    [pinnedItems]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] sm:pt-[max(env(safe-area-inset-top,0px),1.25rem)] pb-2 sm:pb-6 flex flex-col w-full sm:min-h-0 sm:h-auto space-y-3 sm:space-y-4">
      {/* Onboarding automatico per nuovi utenti */}
      {showOnboarding && (
        <Suspense fallback={null}>
          <OnboardingModal isOpen={true} />
        </Suspense>
      )}

      {/* Barra superiore: Modalità Costruttore oppure Saluto / Impostazioni */}
      {isBuilderMode ? (
        <HomeBuilderToolbar
          saving={isSavingLayout}
          onOpenCatalog={() => setIsCatalogOpen(true)}
          onResetDefault={handleResetDefaultLayout}
          onSaveAndExit={handleSaveAndExitBuilder}
        />
      ) : (
        <section className="px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl bg-surface-1 top-highlight shadow-card flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-text-muted capitalize font-medium leading-none mb-1">
              {formattedDate}
            </p>
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-text-main leading-snug">
              {greeting}, {profile?.nickname || 'Utente'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => navigate('/impostazioni')}
            aria-label="Apri impostazioni"
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text-muted hover:text-text-main border border-border-subtle transition-colors pressable shrink-0 shadow-subtle"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Griglia Dinamica delle Card (2 colonne con riempimento denso per supportare 1×1, 2×1, 1×2, 2×2) */}
      {activeLayout.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-1 border border-dashed border-border-strong text-center flex flex-col items-center justify-center gap-3 shadow-subtle">
          <p className="text-sm font-semibold text-text-main">Nessuna card nella Home</p>
          <p className="text-xs text-text-muted max-w-sm">
            {isBuilderMode
              ? 'Premi "Aggiungi" qui sopra per scegliere le card da inserire nella tua Home.'
              : 'Personalizza la tua Home attivando la Modalità Costruttore dalle Impostazioni.'}
          </p>
          {isBuilderMode ? (
            <button
              type="button"
              onClick={() => setIsCatalogOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary font-bold text-xs pressable"
            >
              <Plus className="w-4 h-4" />
              <span>Aggiungi Card</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/?builder=1')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/15 text-primary-text border border-primary/30 font-bold text-xs pressable"
            >
              <span>Personalizza Home</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 grid-flow-row-dense gap-3 sm:gap-4 auto-rows-[minmax(156px,auto)]">
          {activeLayout.map((card, index) => {
            const spanClasses = getHomeCardGridClasses(card.size);
            const isDragging = draggedIndex === index;
            const isDragTarget = dragOverIndex === index && draggedIndex !== index;

            return (
              <div
                key={card.id}
                data-builder-index={index}
                style={
                  isDragging
                    ? {
                        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(1.03)`,
                        zIndex: 50,
                      }
                    : undefined
                }
                className={`relative min-w-0 ${spanClasses} ${
                  isBuilderMode ? 'rounded-2xl sm:rounded-3xl' : ''
                } ${isDragging ? 'shadow-2xl opacity-95' : 'transition-transform duration-150'} ${
                  isDragTarget ? 'ring-2 ring-primary ring-offset-2 ring-offset-bg rounded-2xl sm:rounded-3xl' : ''
                }`}
              >
                <HomeCardRenderer
                  cardId={card.id}
                  size={card.size}
                  isBuilderMode={isBuilderMode}
                  todayISO={todayISO}
                  todayEvents={todayEvents}
                  uncompletedItems={uncompletedItems}
                  onOpenAddEvent={() => setIsAddEventOpen(true)}
                  onToggleItemCheck={handleToggleItemCheck}
                  onQuickTransactionClick={handleQuickTransactionClick}
                />

                {/* Overlay Controlli Modalità Costruttore (con sfocatura bilanciata e trascinamento touch/mouse) */}
                {isBuilderMode && (
                  <div
                    onPointerDown={(e) => {
                      if (e.button !== 0 && e.pointerType === 'mouse') return;
                      dragStartRef.current = {
                        index,
                        startX: e.clientX,
                        startY: e.clientY,
                      };
                      setDraggedIndex(index);
                      setDragOffset({ x: 0, y: 0 });
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      const active = dragStartRef.current;
                      if (!active || active.index !== index) return;
                      setDragOffset({
                        x: e.clientX - active.startX,
                        y: e.clientY - active.startY,
                      });
                      const elements = document.elementsFromPoint(e.clientX, e.clientY);
                      let foundTarget: number | null = null;
                      for (const el of elements) {
                        const rawIdx = (el as HTMLElement).dataset?.builderIndex;
                        if (rawIdx !== undefined) {
                          const parsed = Number(rawIdx);
                          if (!Number.isNaN(parsed) && parsed !== index) {
                            foundTarget = parsed;
                            break;
                          }
                        }
                      }
                      setDragOverIndex(foundTarget);
                    }}
                    onPointerUp={(e) => {
                      const active = dragStartRef.current;
                      if (!active || active.index !== index) return;
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                      if (dragOverIndex !== null && dragOverIndex !== index) {
                        setDraftLayout((prev) => reorderHomeCards(prev, index, dragOverIndex));
                      }
                      dragStartRef.current = null;
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                      setDragOffset({ x: 0, y: 0 });
                    }}
                    onPointerCancel={() => {
                      dragStartRef.current = null;
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                      setDragOffset({ x: 0, y: 0 });
                    }}
                    className="absolute inset-0 z-10 rounded-2xl sm:rounded-3xl border-2 border-dashed border-primary/75 bg-bg/35 backdrop-blur-[2px] p-2 sm:p-2.5 flex flex-col justify-between pointer-events-auto touch-none cursor-grab active:cursor-grabbing select-none"
                  >
                    {/* Riga Superiore: Drag Handle + Rimuovi */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center justify-center bg-surface-1/95 border border-border-strong rounded-xl p-1.5 shadow-subtle">
                        <GripVertical
                          className="w-3.5 h-3.5 text-text-muted"
                          aria-hidden="true"
                        />
                      </div>

                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => setDraftLayout((prev) => removeHomeCard(prev, card.id))}
                        aria-label="Rimuovi card dalla Home"
                        className="p-1.5 rounded-xl bg-danger text-white shadow-subtle transition-opacity hover:opacity-90 pressable"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Riga Inferiore: Selettore Dimensioni (1×1, 2×1, 1×2, 2×2) */}
                    <div className="flex items-center justify-center">
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-surface-1/95 border border-border-strong shadow-subtle"
                      >
                        {HOME_CARD_SIZES.map((sz: HomeCardSize) => {
                          const isSelected = card.size === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setDraftLayout((prev) => resizeHomeCard(prev, card.id, sz))}
                              className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[10px] font-mono font-bold transition-colors pressable ${
                                isSelected
                                  ? 'bg-primary text-on-primary shadow-subtle'
                                  : 'text-text-muted hover:text-text-main hover:bg-surface-2'
                              }`}
                            >
                              {HOME_CARD_SIZE_LABELS[sz]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Catalogo Card Modalità Costruttore */}
      <HomeBuilderCatalogSheet
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        currentLayout={draftLayout}
        onAddCard={(id: HomeCardId) => setDraftLayout((prev) => addHomeCard(prev, id))}
        onRemoveCard={(id: HomeCardId) => setDraftLayout((prev) => removeHomeCard(prev, id))}
      />

      {/* Modal Aggiungi Transazione Rapida */}
      {isAddTxOpen && (
        <Suspense fallback={null}>
          <AddTransactionSheet
            isOpen={isAddTxOpen}
            onClose={() => setIsAddTxOpen(false)}
            accounts={accounts}
            defaultAccountId={defaultAccountId}
            categories={categories}
            initialType={addTxType}
            onSave={handleSaveTransaction}
            onOpenManageCategories={() => {
              setIsAddTxOpen(false);
              setReturnToAddTx(true);
              setIsCategoriesOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* Modal Gestione Categorie */}
      {isCategoriesOpen && (
        <Suspense fallback={null}>
          <ManageCategoriesSheet
            isOpen={isCategoriesOpen}
            onClose={() => {
              setIsCategoriesOpen(false);
              if (returnToAddTx) {
                setReturnToAddTx(false);
                setIsAddTxOpen(true);
              }
            }}
            categories={categories}
            onSaveCategories={async (newCats) => {
              if (!user) return;
              await saveCategories(user.uid, newCats);
              setCategoriesOptimistic(newCats);
            }}
          />
        </Suspense>
      )}

      {/* Modal Creazione Primo Conto dalla Home */}
      {isAccountsOpen && (
        <Suspense fallback={null}>
          <AccountsSheet
            isOpen={isAccountsOpen}
            onClose={() => {
              setIsAccountsOpen(false);
              setOpenTxAfterAccountCreate(false);
            }}
            accounts={activeAccounts}
            transactions={transactions}
            onSaveAccount={async (accData) => {
              if (!user) return;
              const createdId = await saveAccount(user.uid, accData);
              try {
                localStorage.setItem('core_portafoglio_selected_acc', createdId);
              } catch {
                // Ignora errori storage
              }
              if (openTxAfterAccountCreate) {
                setIsAccountsOpen(false);
                setOpenTxAfterAccountCreate(false);
                setIsAddTxOpen(true);
              }
            }}
            onDeleteAccount={async (accountId) => {
              if (!user) return;
              await deleteAccountAndTransactions(user.uid, accountId);
            }}
          />
        </Suspense>
      )}

      {/* Modal Aggiungi Impegno Rapido */}
      {isAddEventOpen && (
        <Suspense fallback={null}>
          <EventEditSheet
            isOpen={isAddEventOpen}
            onClose={() => setIsAddEventOpen(false)}
            dateISO={todayISO}
            initialSlot="mattina"
            categories={agendaCategories}
            onOpenManageCategories={() => setIsAgendaCategoriesOpen(true)}
            onSave={handleSaveAgendaEvent}
          />
        </Suspense>
      )}

      {/* Modal Gestione Categorie Impegni da Home */}
      {isAgendaCategoriesOpen && (
        <Suspense fallback={null}>
          <ManageAgendaCategoriesSheet
            isOpen={isAgendaCategoriesOpen}
            onClose={() => setIsAgendaCategoriesOpen(false)}
            categories={agendaCategories}
            onSaveCategories={async (next: AgendaCategory[]) => {
              if (!user) return;
              await saveAgendaCategories(user.uid, next);
              setAgendaCategoriesOptimistic(next);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
