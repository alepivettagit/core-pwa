import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Calendar,
  Wallet,
  ListTodo,
  ArrowDownLeft,
  ArrowUpRight,
  Circle,
  Plus,
  Sparkles,
  Mic,
  Keyboard,
  HeartPulse,
  Dumbbell,
  Scale,
  Utensils,
  TrendingUp,
} from 'lucide-react';
import { HomeCardId, HomeCardSize } from '../types';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/DataContext';
import { AgendaEvent, AgendaSlot } from '../../modules/impegni/types';
import { ListItem } from '../../modules/liste/types';
import { TransactionType } from '../../modules/portafoglio/types';
import { calculateTotalNetWorth, calculateMonthlyTotals } from '../../modules/portafoglio/balance';
import { formatCents } from '../lib/money';
import { computeWeightSummary, formatWeightKg, formatDeltaKg } from '../../modules/peso/bodyMetricsEngine';
import { extractYoutubeUrl, extractYoutubeVideoId, stripYoutubeUrls } from '../../modules/liste/youtube';
import { YoutubeVideoCard } from '../../modules/liste/YoutubeVideoCard';
import { Skeleton } from '../ui/Skeleton';

const SLOT_LABELS: Record<AgendaSlot, string> = {
  mattina: 'mattina',
  pome: 'pomeriggio',
  sera: 'sera',
};

export interface HomeCardRendererProps {
  cardId: HomeCardId;
  size: HomeCardSize;
  isBuilderMode: boolean;
  todayISO: string;
  todayEvents: AgendaEvent[];
  uncompletedItems: ListItem[];
  onOpenAddEvent: () => void;
  onToggleItemCheck: (e: React.MouseEvent, item: ListItem) => void;
  onQuickTransactionClick: (type: TransactionType) => void;
}

export const HomeCardRenderer: React.FC<HomeCardRendererProps> = ({
  cardId,
  size,
  isBuilderMode,
  todayISO,
  todayEvents,
  uncompletedItems,
  onOpenAddEvent,
  onToggleItemCheck,
  onQuickTransactionClick,
}) => {
  const navigate = useNavigate();
  const { profile, aiFeatures, benessereFeatures } = useAuth();
  const {
    accounts,
    accountsLoaded,
    transactions,
    transactionsLoaded,
    lists,
    listsLoaded,
    pinnedList,
    pinnedItems,
    pinnedItemsLoaded,
    currentWeekLoaded,
    agendaCategories,
    workouts,
    workoutsLoaded,
    bodyEntries,
    bodyEntriesLoaded,
    bodyGoal,
    foodScans,
    foodScansLoaded,
  } = useAppData();

  const isExpanded = size === 'tall' || size === 'lg';
  const scrollListMaxH = isExpanded ? 'max-h-72 sm:max-h-80' : 'max-h-36 sm:max-h-44';
  const guardNav = (path: string) => {
    if (isBuilderMode) return;
    navigate(path);
  };

  const agendaCategoriesById = useMemo(
    () => new Map(agendaCategories.map((c) => [c.id, c])),
    [agendaCategories]
  );

  // KPI Portafoglio Saldo & Cashflow mese
  const currentMonthISO = todayISO.slice(0, 7);
  const netWorthCents = useMemo(
    () => calculateTotalNetWorth(accounts.filter((a) => !a.archived), transactions),
    [accounts, transactions]
  );
  const monthlyTotals = useMemo(
    () => calculateMonthlyTotals(transactions, currentMonthISO),
    [transactions, currentMonthISO]
  );

  // KPI Peso
  const weightSummary = useMemo(
    () => computeWeightSummary(bodyEntries, bodyGoal),
    [bodyEntries, bodyGoal]
  );

  // Ultime scansioni nutrizione
  const recentScans = useMemo(
    () => [...foodScans].sort((a, b) => b.createdAt - a.createdAt).slice(0, isExpanded ? 4 : 2),
    [foodScans, isExpanded]
  );

  const activeWorkouts = useMemo(
    () => workouts.slice(0, isExpanded ? 5 : 3),
    [workouts, isExpanded]
  );

  const disabledContentClass = isBuilderMode ? 'pointer-events-none' : '';

  switch (cardId) {
    case 'impegni':
      return (
        <article
          onClick={() => guardNav('/impegni')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) => !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/impegni')}
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-impegni/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="min-h-0 flex-1 flex flex-col">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-1.5 shrink-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-impegni/10 text-mod-impegni flex items-center justify-center border border-mod-impegni/20 shrink-0">
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                  Impegni
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                  {!currentWeekLoaded && todayEvents.length === 0
                    ? 'Caricamento…'
                    : todayEvents.length === 0
                    ? 'Nessuno oggi'
                    : `${todayEvents.length} oggi`}
                </p>
              </div>
            </div>

            <div className={`flex-1 flex flex-col justify-start min-h-0 my-1 overflow-y-auto no-scrollbar momentum-scroll ${scrollListMaxH}`}>
              {!currentWeekLoaded && todayEvents.length === 0 ? (
                <div className="space-y-1.5 py-1">
                  <Skeleton className="h-7 rounded-lg" />
                  <Skeleton className="h-7 rounded-lg" />
                </div>
              ) : todayEvents.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-3 px-2 text-center text-[11px] text-text-muted bg-surface-2/40 rounded-xl border border-dashed border-border-subtle">
                  Nessun impegno oggi
                </div>
              ) : (
                <div className="space-y-1">
                  {todayEvents.map((evt) => {
                    const cat = evt.categoryId ? agendaCategoriesById.get(evt.categoryId) : undefined;
                    return (
                      <div
                        key={evt.id}
                        style={
                          cat
                            ? {
                                backgroundColor: `${cat.color}14`,
                                borderColor: `${cat.color}38`,
                                borderLeftColor: cat.color,
                                borderLeftWidth: '3px',
                              }
                            : undefined
                        }
                        className="px-2 py-1.5 rounded-lg bg-surface-2 border border-white/5 text-[11px] flex items-center gap-1.5 min-w-0"
                      >
                        <span className="font-mono font-bold text-mod-impegni tabular-nums shrink-0">
                          {evt.time || SLOT_LABELS[evt.slot]}
                        </span>
                        <span className="font-medium text-text-main truncate">{evt.title}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-border-subtle shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAddEvent();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 rounded-xl bg-mod-impegni/10 hover:bg-mod-impegni/15 text-mod-impegni font-semibold text-[11px] sm:text-xs border border-mod-impegni/20 transition-colors pressable"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aggiungi impegno</span>
              </button>
            </div>
          </div>
        </article>
      );

    case 'liste':
      return (
        <article
          onClick={() => guardNav(pinnedList ? `/liste?open=${pinnedList.code}` : '/liste')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) =>
            !isBuilderMode &&
            (e.key === 'Enter' || e.key === ' ') &&
            navigate(pinnedList ? `/liste?open=${pinnedList.code}` : '/liste')
          }
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-liste/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="min-h-0 flex-1 flex flex-col">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-1.5 shrink-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-liste/10 text-mod-liste flex items-center justify-center border border-mod-liste/20 shrink-0">
                <ListTodo className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                    {pinnedList ? pinnedList.name : 'Liste'}
                  </h2>
                  {pinnedList && profile?.pinnedListCode === pinnedList.code && (
                    <span aria-label="Fissata in Home" className="text-mod-liste text-[10px] shrink-0 font-bold">
                      📌
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                  {!listsLoaded && !pinnedList
                    ? 'Caricamento…'
                    : pinnedList
                    ? !pinnedItemsLoaded && pinnedItems.length === 0
                      ? 'Caricamento…'
                      : uncompletedItems.length === 0
                      ? 'Tutto fatto'
                      : `${uncompletedItems.length} da fare`
                    : `${lists.length} attive`}
                </p>
              </div>
            </div>

            <div className={`flex-1 flex flex-col justify-start min-h-0 my-1 overflow-y-auto no-scrollbar momentum-scroll ${scrollListMaxH}`}>
              {(!listsLoaded && lists.length === 0) || (pinnedList && !pinnedItemsLoaded && pinnedItems.length === 0) ? (
                <div className="space-y-1.5 py-1">
                  <Skeleton className="h-7 rounded-lg" />
                  <Skeleton className="h-7 rounded-lg" />
                </div>
              ) : !pinnedList ? (
                <div className="flex-1 flex items-center justify-center py-2 text-center text-[11px] text-text-muted">
                  Nessuna lista
                </div>
              ) : uncompletedItems.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-3 px-2 text-center text-[11px] text-text-muted bg-surface-2/40 rounded-xl border border-dashed border-border-subtle">
                  Tutto completato! 🎉
                </div>
              ) : (
                <div className="space-y-1">
                  {uncompletedItems.map((item) => {
                    const combinedText = `${item.text} ${item.note || ''}`.trim();
                    const ytId = extractYoutubeVideoId(combinedText);
                    const watchUrl = ytId ? extractYoutubeUrl(combinedText, ytId) : null;
                    const cleanText = ytId ? stripYoutubeUrls(item.text) : '';

                    return (
                      <div
                        key={item.id}
                        onClick={(e) => onToggleItemCheck(e, item)}
                        className="px-2 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-white/5 text-[11px] flex items-start gap-2 transition-colors cursor-pointer group/item"
                      >
                        {ytId && watchUrl ? (
                          <YoutubeVideoCard
                            videoId={ytId}
                            watchUrl={watchUrl}
                            initialMeta={item.youtube}
                            extraText={cleanText || undefined}
                            listCode={pinnedList?.code}
                            itemId={item.id}
                            compact
                            footerRight={
                              <Circle className="w-3 h-3 text-text-muted group-hover/item:text-mod-liste shrink-0" />
                            }
                          />
                        ) : (
                          <>
                            <Circle className="w-3 h-3 text-text-muted group-hover/item:text-mod-liste shrink-0 mt-0.5" />
                            <span className="font-medium text-text-main break-words leading-snug flex-1 min-w-0">
                              {item.text}
                            </span>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-border-subtle shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(pinnedList ? `/liste?open=${pinnedList.code}` : '/liste');
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 rounded-xl bg-mod-liste/10 hover:bg-mod-liste/15 text-mod-liste font-semibold text-[11px] sm:text-xs border border-mod-liste/20 transition-colors pressable"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aggiungi alla lista</span>
              </button>
            </div>
          </div>
        </article>
      );

    case 'core_assistant':
      return (
        <article
          onClick={() => {
            if (!isBuilderMode) {
              window.dispatchEvent(new CustomEvent('core:open-assistant', { detail: { autoVoice: false } }));
            }
          }}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) =>
            !isBuilderMode &&
            (e.key === 'Enter' || e.key === ' ') &&
            window.dispatchEvent(new CustomEvent('core:open-assistant', { detail: { autoVoice: false } }))
          }
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight border border-border-subtle hover:border-primary/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="min-h-0 flex-1 flex flex-col">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-1.5 shrink-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-primary/15 text-primary-text flex items-center justify-center border border-primary/25 shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight break-words">
                  Inserisci con Core
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                  Voce o prompt IA
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center gap-1.5 my-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.dispatchEvent(new CustomEvent('core:open-assistant', { detail: { autoVoice: true } }));
                }}
                className="flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary-text font-semibold text-[11px] sm:text-xs border border-primary/25 transition-colors pressable whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>Parla con Core</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.dispatchEvent(new CustomEvent('core:open-assistant', { detail: { autoVoice: false } }));
                }}
                className="flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text-main font-semibold text-[11px] sm:text-xs border border-border-subtle transition-colors pressable whitespace-nowrap"
              >
                <Keyboard className="w-3.5 h-3.5 shrink-0 text-text-muted" />
                <span>Scrivi prompt</span>
              </button>
            </div>
          </div>
        </article>
      );

    case 'portafoglio':
      return (
        <article
          className={`h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight border border-border-subtle shadow-card flex flex-col justify-between select-none ${disabledContentClass}`}
        >
          <div className="min-h-0 flex-1 flex flex-col">
            <div
              onClick={() => guardNav('/portafoglio')}
              role={isBuilderMode ? undefined : 'button'}
              tabIndex={isBuilderMode ? undefined : 0}
              onKeyDown={(e) => !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/portafoglio')}
              className={`flex items-center gap-2 sm:gap-2.5 min-w-0 mb-1.5 shrink-0 group/header select-none ${
                isBuilderMode ? '' : 'cursor-pointer'
              }`}
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-success/10 text-success group-hover/header:bg-success/20 flex items-center justify-center border border-success/20 shrink-0 transition-colors">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xs sm:text-sm font-bold text-text-main group-hover/header:text-success tracking-tight leading-tight break-words transition-colors">
                  Money manager
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                  Rapidi
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center gap-1.5 my-1">
              <button
                type="button"
                onClick={() => onQuickTransactionClick('expense')}
                className="flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 rounded-xl bg-danger/10 hover:bg-danger/15 text-danger font-semibold text-[11px] sm:text-xs border border-danger/20 transition-colors pressable whitespace-nowrap"
              >
                <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Nuova spesa</span>
              </button>
              <button
                type="button"
                onClick={() => onQuickTransactionClick('income')}
                className="flex items-center justify-center gap-1.5 py-1.5 sm:py-2 px-2 rounded-xl bg-success/10 hover:bg-success/15 text-success font-semibold text-[11px] sm:text-xs border border-success/20 transition-colors pressable whitespace-nowrap"
              >
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span>Nuova entrata</span>
              </button>
            </div>
          </div>
        </article>
      );

    case 'portafoglio_saldo':
      return (
        <article
          onClick={() => guardNav('/portafoglio')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) => !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/portafoglio')}
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-portafoglio/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-2 shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-portafoglio/10 text-mod-portafoglio flex items-center justify-center border border-mod-portafoglio/20 shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                Saldo &amp; Cashflow
              </h2>
              <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                {format(new Date(`${todayISO}T12:00:00`), 'MMMM yyyy')}
              </p>
            </div>
          </div>

          {!accountsLoaded || !transactionsLoaded ? (
            <div className="space-y-1.5 py-1">
              <Skeleton className="h-7 rounded-lg" />
              <Skeleton className="h-6 rounded-lg" />
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-text-muted font-semibold">
                  Patrimonio Attivo
                </p>
                <p className="text-lg sm:text-2xl font-extrabold text-text-main font-mono tabular-nums tracking-tight">
                  {formatCents(netWorthCents)}
                </p>
              </div>
              <div
                className={`grid gap-1.5 pt-1.5 border-t border-border-subtle text-[11px] ${
                  size === 'wide' || size === 'lg' ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                <div className="px-2 py-1 rounded-lg bg-success/10 border border-success/15">
                  <span className="block text-[10px] text-success font-medium">Entrate</span>
                  <span className="font-mono font-bold text-success tabular-nums">
                    {formatCents(monthlyTotals.totalIncomeCents)}
                  </span>
                </div>
                <div className="px-2 py-1 rounded-lg bg-danger/10 border border-danger/15">
                  <span className="block text-[10px] text-danger font-medium">Uscite</span>
                  <span className="font-mono font-bold text-danger tabular-nums">
                    {formatCents(monthlyTotals.totalExpenseCents)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </article>
      );

    case 'palestra':
      return (
        <article
          onClick={() => guardNav('/benessere/palestra')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) =>
            !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/benessere/palestra')
          }
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-palestra/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-1.5 shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-palestra/10 text-mod-palestra flex items-center justify-center border border-mod-palestra/20 shrink-0">
              <Dumbbell className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                Palestra
              </h2>
              <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                {!workoutsLoaded && workouts.length === 0
                  ? 'Caricamento…'
                  : `${workouts.length} ${workouts.length === 1 ? 'scheda' : 'schede'}`}
              </p>
            </div>
          </div>

          <div className={`flex-1 flex flex-col justify-start min-h-0 my-1 overflow-y-auto no-scrollbar ${scrollListMaxH}`}>
            {!workoutsLoaded && workouts.length === 0 ? (
              <div className="space-y-1.5 py-1">
                <Skeleton className="h-7 rounded-lg" />
                <Skeleton className="h-7 rounded-lg" />
              </div>
            ) : activeWorkouts.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-3 px-2 text-center text-[11px] text-text-muted bg-surface-2/40 rounded-xl border border-dashed border-border-subtle">
                Nessuna scheda attiva
              </div>
            ) : (
              <div className="space-y-1">
                {activeWorkouts.map((w) => (
                  <div
                    key={w.code}
                    className="px-2 py-1.5 rounded-lg bg-surface-2 border border-white/5 text-[11px] flex items-center justify-between gap-1.5 min-w-0"
                  >
                    <span className="font-medium text-text-main truncate">{w.name}</span>
                    <span className="text-[10px] font-mono text-mod-palestra shrink-0">
                      {w.days?.length ?? 0}g
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>
      );

    case 'peso':
      return (
        <article
          onClick={() => guardNav('/benessere/peso')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) => !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/benessere/peso')}
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-palestra/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-2 shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-palestra/10 text-mod-palestra flex items-center justify-center border border-mod-palestra/20 shrink-0">
              <Scale className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                Peso Corporeo
              </h2>
              <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                Progressi
              </p>
            </div>
          </div>

          {!bodyEntriesLoaded && bodyEntries.length === 0 ? (
            <div className="space-y-1.5 py-1">
              <Skeleton className="h-8 rounded-lg" />
              <Skeleton className="h-5 rounded-lg" />
            </div>
          ) : !weightSummary.latest ? (
            <div className="flex-1 flex items-center justify-center py-3 px-2 text-center text-[11px] text-text-muted bg-surface-2/40 rounded-xl border border-dashed border-border-subtle">
              Nessuna pesata
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center gap-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-2xl font-extrabold text-text-main font-mono tabular-nums">
                  {formatWeightKg(weightSummary.latest.weightKg)}
                </span>
                <span className="text-xs text-text-muted font-semibold">kg</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                {weightSummary.latestMovingAvgKg !== null && (
                  <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-border-subtle text-text-secondary font-mono tabular-nums">
                    Media {formatWeightKg(weightSummary.latestMovingAvgKg)} kg
                  </span>
                )}
                {weightSummary.toGoalKg !== null && (
                  <span className="px-2 py-0.5 rounded-md bg-mod-palestra/10 border border-mod-palestra/20 text-mod-palestra font-mono font-semibold tabular-nums">
                    Target {formatDeltaKg(weightSummary.toGoalKg)}
                  </span>
                )}
              </div>
            </div>
          )}
        </article>
      );

    case 'nutrizione':
      return (
        <article
          onClick={() => guardNav('/benessere/nutrizione')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) =>
            !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/benessere/nutrizione')
          }
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-palestra/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 mb-1.5 shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-palestra/10 text-mod-palestra flex items-center justify-center border border-mod-palestra/20 shrink-0">
              <Utensils className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                Scanner Cibo IA
              </h2>
              <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                {!foodScansLoaded && foodScans.length === 0
                  ? 'Caricamento…'
                  : `${foodScans.length} analisi`}
              </p>
            </div>
          </div>

          <div className={`flex-1 flex flex-col justify-start min-h-0 my-1 overflow-y-auto no-scrollbar ${scrollListMaxH}`}>
            {!foodScansLoaded && foodScans.length === 0 ? (
              <div className="space-y-1.5 py-1">
                <Skeleton className="h-7 rounded-lg" />
                <Skeleton className="h-7 rounded-lg" />
              </div>
            ) : recentScans.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-3 px-2 text-center text-[11px] text-text-muted bg-surface-2/40 rounded-xl border border-dashed border-border-subtle">
                Scansiona il tuo primo pasto
              </div>
            ) : (
              <div className="space-y-1">
                {recentScans.map((scan) => (
                  <div
                    key={scan.id}
                    className="px-2 py-1.5 rounded-lg bg-surface-2 border border-white/5 text-[11px] flex items-center justify-between gap-1.5 min-w-0"
                  >
                    <span className="font-medium text-text-main truncate">{scan.name}</span>
                    <span className="font-mono font-bold text-mod-palestra tabular-nums shrink-0">
                      {scan.kcal} kcal
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>
      );

    case 'benessere_hub':
    default:
      return (
        <article
          onClick={() => guardNav('/benessere')}
          role={isBuilderMode ? undefined : 'button'}
          tabIndex={isBuilderMode ? undefined : 0}
          onKeyDown={(e) => !isBuilderMode && (e.key === 'Enter' || e.key === ' ') && navigate('/benessere')}
          className={`group h-full p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-surface-1 top-highlight hover:border-mod-palestra/40 shadow-card transition-colors flex flex-col justify-between select-none ${
            isBuilderMode ? '' : 'cursor-pointer'
          } ${disabledContentClass}`}
        >
          <div className="min-h-0 flex-1 flex flex-col">
            <div className="flex items-center gap-2 sm:gap-2.5 mb-2 shrink-0">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-mod-palestra/10 text-mod-palestra flex items-center justify-center border border-mod-palestra/20 shrink-0">
                <HeartPulse className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xs sm:text-sm font-bold text-text-main tracking-tight leading-tight truncate">
                  Benessere
                </h2>
                <p className="text-[10px] sm:text-xs text-text-muted leading-tight truncate">
                  Accesso rapido
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center gap-1.5">
              {benessereFeatures.workouts && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/benessere/palestra');
                  }}
                  className="flex items-center gap-2 p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-[11px] sm:text-xs font-semibold text-text-main transition-colors pressable"
                >
                  <Dumbbell className="w-3.5 h-3.5 text-mod-palestra shrink-0" aria-hidden="true" />
                  <span className="truncate">Palestra &amp; Schede</span>
                </button>
              )}
              {benessereFeatures.weight && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/benessere/peso');
                  }}
                  className="flex items-center gap-2 p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-[11px] sm:text-xs font-semibold text-text-main transition-colors pressable"
                >
                  <Scale className="w-3.5 h-3.5 text-mod-palestra shrink-0" aria-hidden="true" />
                  <span className="truncate">Peso &amp; Progressi</span>
                </button>
              )}
              {aiFeatures.foodScanner && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/benessere/nutrizione');
                  }}
                  className="flex items-center gap-2 p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-[11px] sm:text-xs font-semibold text-text-main transition-colors pressable"
                >
                  <Utensils className="w-3.5 h-3.5 text-mod-palestra shrink-0" aria-hidden="true" />
                  <span className="truncate">Scanner Cibo IA</span>
                </button>
              )}
            </div>
          </div>
        </article>
      );
  }
};
