import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../core/context/AuthContext';
import { useAppData } from '../../core/context/DataContext';
import { useToast } from '../../core/ui/Toast';
import { Transaction } from './types';
import {
  saveAccount,
  deleteAccountAndTransactions,
  saveTransaction,
  deleteTransaction,
  saveCategories
} from './portafoglioService';
import {
  calculateAccountBalance,
  calculateMonthlyTotals,
  calculateCategoryBreakdown
} from './balance';
import { formatCents } from '../../core/lib/money';
import { DonutChart } from './DonutChart';

const AddTransactionSheet = lazy(() =>
  import('./AddTransactionSheet').then((m) => ({ default: m.AddTransactionSheet }))
);
const AccountsSheet = lazy(() =>
  import('./AccountsSheet').then((m) => ({ default: m.AccountsSheet }))
);
const ManageCategoriesSheet = lazy(() =>
  import('./ManageCategoriesSheet').then((m) => ({ default: m.ManageCategoriesSheet }))
);
import {
  Plus,
  SlidersHorizontal,
  Receipt,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ChevronDown,
  Search,
  X,
  Eye,
  EyeOff,
  Wallet
} from 'lucide-react';
import { Button } from '../../core/ui/Button';
import { EmptyState } from '../../core/ui/EmptyState';
import { Skeleton } from '../../core/ui/Skeleton';
import { format, parseISO, isToday, isYesterday } from 'date-fns';
import { it } from 'date-fns/locale';

export type TimePeriod = 'month' | 'year' | 'all';

/**
 * Modulo Portafoglio:
 * 1. In cima (Full-Width): Saldo del conto attivo, cashflow (Entrate, Uscite, Margine) e azioni rapide.
 * 2. Selettore Periodo a Pillole: "Questo mese", "Questo anno", "Sempre".
 * 3. Due sezioni affiancate:
 *    - Colonna Sinistra (Grafico & Categorie): Donut Chart con toggle Uscite/Entrate e lista categorie.
 *    - Colonna Destra (Spese & Movimenti): Elenco delle transazioni raggruppate per data.
 * 4. Ottimizzazione Mobile: Tab switcher intuitivo [ 📋 Movimenti ] [ 📊 Grafico ].
 */
export const PortafoglioView: React.FC = () => {
  const { user } = useAuth();
  const {
    accounts,
    accountsLoaded,
    transactions,
    transactionsLoaded,
    categories,
    setCategoriesOptimistic,
  } = useAppData();
  const { showToast } = useToast();
  const isLoadingTx = !transactionsLoaded;

  // Conto selezionato
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() => {
    try {
      return localStorage.getItem('core_portafoglio_selected_acc') || '';
    } catch {
      return '';
    }
  });

  // Periodo selezionato: 'month' (Questo mese), 'year' (Questo anno), 'all' (Sempre)
  const [period, setPeriod] = useState<TimePeriod>('month');

  // Calcolo prefisso temporale in base al periodo
  const now = new Date();
  const currentMonthISO = format(now, 'yyyy-MM');
  const currentYearISO = format(now, 'yyyy');

  const periodFilter =
    period === 'month'
      ? currentMonthISO
      : period === 'year'
      ? currentYearISO
      : '';

  // Modali
  const [searchParams, setSearchParams] = useSearchParams();
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [initialTxType, setInitialTxType] = useState<'expense' | 'income'>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isAccountsOpen, setIsAccountsOpen] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);
  const [returnToAddTx, setReturnToAddTx] = useState(false);

  // Tab grafico attivo (Spese / Entrate con supporto Swipe)
  const [activeChartTab, setActiveChartTab] = useState<'expense' | 'income'>('expense');
  const touchStartXRef = useRef<number | null>(null);

  // Tab di visualizzazione su smartphone (Movimenti vs Grafico)
  const [mobileViewTab, setMobileViewTab] = useState<'transactions' | 'chart'>('transactions');

  // Privacy saldo: nasconde o mostra il saldo principale (persistito in localStorage)
  const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('core_portafoglio_hide_balance') === 'true';
    } catch {
      return false;
    }
  });

  const toggleBalanceHidden = () => {
    setIsBalanceHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('core_portafoglio_hide_balance', String(next));
      } catch {
        // Ignora errori storage in navigazione privata
      }
      return next;
    });
  };

  // Ricerca contestuale per titolo o categoria (attivata da lente Header)
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Ascolto evento dall'Header per aprire e focalizzare la ricerca
  useEffect(() => {
    const handleToggleSearch = () => {
      setMobileViewTab('transactions');
      setIsSearchOpen((prev) => {
        const next = !prev;
        if (next) {
          setTimeout(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          }, 50);
        }
        return next;
      });
    };

    window.addEventListener('portafoglio:toggle-search', handleToggleSearch);
    return () => window.removeEventListener('portafoglio:toggle-search', handleToggleSearch);
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchEndX - touchStartXRef.current;
    if (deltaX < -40) {
      setActiveChartTab('income');
    } else if (deltaX > 40) {
      setActiveChartTab('expense');
    }
    touchStartXRef.current = null;
  };

  // Allineamento conto attivo
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.archived), [accounts]);
  useEffect(() => {
    const quickParam = searchParams.get('quick');
    if (quickParam !== 'income' && quickParam !== 'expense') return;
    if (!accountsLoaded) return;

    setInitialTxType(quickParam);
    setEditingTx(null);
    if (activeAccounts.length === 0) {
      setIsAccountsOpen(true);
    } else {
      setIsAddTxOpen(true);
    }

    const next = new URLSearchParams(searchParams);
    next.delete('quick');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, accountsLoaded, activeAccounts.length]);

  useEffect(() => {
    if (activeAccounts.length > 0) {
      const exists = activeAccounts.some((a) => a.id === selectedAccountId);
      if (!exists) {
        const fallbackId = activeAccounts[0].id;
        setSelectedAccountId(fallbackId);
        try {
          localStorage.setItem('core_portafoglio_selected_acc', fallbackId);
        } catch {}
      }
    }
  }, [activeAccounts, selectedAccountId]);

  const handleSelectAccount = (id: string) => {
    setSelectedAccountId(id);
    try {
      localStorage.setItem('core_portafoglio_selected_acc', id);
    } catch {}
  };

  const selectedAccount = activeAccounts.find((a) => a.id === selectedAccountId) || activeAccounts[0];
  const currentAccountId = selectedAccount?.id || '';

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [`${c.type}:${c.name}`, c])),
    [categories]
  );

  // Saldo e metriche del periodo per il conto selezionato
  const displayedBalance = useMemo(
    () => (selectedAccount ? calculateAccountBalance(selectedAccount, transactions) : 0),
    [selectedAccount, transactions]
  );

  const periodTotals = useMemo(
    () => calculateMonthlyTotals(transactions, periodFilter, currentAccountId),
    [transactions, periodFilter, currentAccountId]
  );

  const expenseBreakdown = useMemo(
    () => calculateCategoryBreakdown(transactions, periodFilter, currentAccountId, 'expense', categories),
    [transactions, periodFilter, currentAccountId, categories]
  );

  const incomeBreakdown = useMemo(
    () => calculateCategoryBreakdown(transactions, periodFilter, currentAccountId, 'income', categories),
    [transactions, periodFilter, currentAccountId, categories]
  );

  // Transazioni filtrate per periodo, conto e ricerca contestuale (titolo o categoria)
  const filteredTransactions = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return transactions.filter((tx) => {
      if (periodFilter && !tx.date.startsWith(periodFilter)) return false;
      const isAccountMatch =
        tx.accountId === currentAccountId ||
        (tx.type === 'transfer' && tx.transferToAccountId === currentAccountId);
      if (!isAccountMatch) return false;

      if (!query) return true;

      const matchesTitle = tx.title ? tx.title.toLowerCase().includes(query) : false;
      const matchesCategory = tx.category ? tx.category.toLowerCase().includes(query) : false;
      const matchesNote = tx.note ? tx.note.toLowerCase().includes(query) : false;

      return matchesTitle || matchesCategory || matchesNote;
    });
  }, [transactions, periodFilter, currentAccountId, searchQuery]);

  // Raggruppamento transazioni per giorno (ordinate per createdAt decrescente nel giorno)
  const groupedTransactions = useMemo(() => {
    const grouped: Record<string, Transaction[]> = {};
    for (const tx of filteredTransactions) {
      if (!grouped[tx.date]) {
        grouped[tx.date] = [];
      }
      grouped[tx.date].push(tx);
    }
    for (const list of Object.values(grouped)) {
      if (list.length > 1) {
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      }
    }
    return grouped;
  }, [filteredTransactions]);

  const formatTxGroupDate = (dateISO: string) => {
    try {
      const d = parseISO(dateISO);
      if (isToday(d)) return 'Oggi';
      if (isYesterday(d)) return 'Ieri';
      return format(d, 'EEEE d MMMM yyyy', { locale: it });
    } catch {
      return dateISO;
    }
  };

  const handleSaveTx = async (txData: Omit<Transaction, 'id' | 'createdAt'>, id?: string) => {
    if (!user) return;
    await saveTransaction(user.uid, txData, id);
  };

  const handleDeleteTx = async (id: string) => {
    if (!user) return;
    const toDelete = transactions.find((t) => t.id === id);
    await deleteTransaction(user.uid, id);

    showToast({
      message: 'Movimento eliminato.',
      type: 'info',
      duration: 6000,
      onUndo: toDelete
        ? async () => {
            await saveTransaction(user.uid, toDelete, toDelete.id);
          }
        : undefined,
    });
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (!user) return;
    await deleteAccountAndTransactions(user.uid, accountId);
  };

  const isNoAccounts = accountsLoaded && activeAccounts.length === 0;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-20 sm:pb-6 space-y-5">
      {isNoAccounts ? (
        <EmptyState
          icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
          title="Crea il tuo primo conto"
          description="Per iniziare a monitorare entrate, uscite e saldi, crea il tuo primo conto (es. Conto Corrente, Contanti o Carta)."
          actionLabel="Crea Conto"
          onAction={() => setIsAccountsOpen(true)}
          accentColor="var(--mod-portafoglio)"
        />
      ) : (
        <>
      {/* 1. SEZIONE IN CIMA: SALDO EROE (Full-Width) */}
      <section className="p-5 sm:p-6 rounded-3xl bg-surface-1 top-highlight shadow-card border border-border-subtle flex flex-col justify-between gap-4">
        {/* Riga superiore: Nome conto con pulsante cambio conto & Saldo */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="w-2 h-2 rounded-full bg-mod-portafoglio shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted truncate">
              {selectedAccount ? selectedAccount.name : 'Nessun conto'}
            </span>
            <button
              type="button"
              onClick={() => setIsAccountsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-xs font-medium text-text-muted hover:text-text-main transition-colors pressable shrink-0 ml-0.5"
              aria-label="Cambia o gestisci conti"
            >
              <SlidersHorizontal className="w-3 h-3 text-text-muted" aria-hidden="true" />
              <span>Conti ({activeAccounts.length})</span>
              <ChevronDown className="w-3 h-3 text-text-muted" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-2.5 mt-1">
            <h1 className="text-3xl sm:text-4xl font-extrabold font-mono text-text-main tabular-nums tracking-tight truncate">
              {!transactionsLoaded || !accountsLoaded ? (
                <Skeleton className="h-9 w-36 rounded-xl inline-block" />
              ) : isBalanceHidden ? (
                '••••••'
              ) : (
                formatCents(displayedBalance)
              )}
            </h1>
            {transactionsLoaded && accountsLoaded && (
              <button
                type="button"
                onClick={toggleBalanceHidden}
                aria-label={isBalanceHidden ? 'Mostra saldo' : 'Nascondi saldo'}
                className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border-subtle text-text-muted hover:text-text-main transition-colors pressable shrink-0"
              >
                {isBalanceHidden ? (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Selettore rapido conti (se presenti multipli) */}
        {activeAccounts.length > 1 && (
          <nav aria-label="Selettore conto attivo" className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar select-none pt-1 border-t border-border-subtle">
            {activeAccounts.map((acc) => {
              const isSelected = selectedAccountId === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSelectAccount(acc.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors pressable ${
                    isSelected
                      ? 'bg-text-main text-bg shadow-subtle'
                      : 'bg-surface-2 border border-border-subtle text-text-muted hover:text-text-main'
                  }`}
                >
                  {acc.name}
                </button>
              );
            })}
          </nav>
        )}

        {/* Indicatori Cashflow (Entrate / Uscite / Margine) per il periodo selezionato */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-3 border-t border-border-subtle text-xs">
          <div className="min-w-0 bg-surface-2/60 p-2.5 rounded-xl border border-white/5">
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block truncate">Entrate</span>
            {!transactionsLoaded ? (
              <Skeleton className="h-4 w-16 rounded mt-1" />
            ) : (
              <span className="text-xs sm:text-sm font-bold font-mono tabular-nums text-success mt-0.5 block truncate">
                +{formatCents(periodTotals.totalIncomeCents)}
              </span>
            )}
          </div>

          <div className="min-w-0 bg-surface-2/60 p-2.5 rounded-xl border border-white/5">
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block truncate">Uscite</span>
            {!transactionsLoaded ? (
              <Skeleton className="h-4 w-16 rounded mt-1" />
            ) : (
              <span className="text-xs sm:text-sm font-bold font-mono tabular-nums text-danger mt-0.5 block truncate">
                -{formatCents(periodTotals.totalExpenseCents)}
              </span>
            )}
          </div>

          <div className="min-w-0 bg-surface-2/60 p-2.5 rounded-xl border border-white/5">
            <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block truncate">Margine</span>
            {!transactionsLoaded ? (
              <Skeleton className="h-4 w-16 rounded mt-1" />
            ) : (
              <span
                className={`text-xs sm:text-sm font-bold font-mono tabular-nums mt-0.5 block truncate ${
                  periodTotals.netMarginCents >= 0 ? 'text-success' : 'text-danger'
                }`}
              >
                {periodTotals.netMarginCents >= 0 ? '+' : ''}
                {formatCents(periodTotals.netMarginCents)}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 2. SELETTORE PERIODO (Questo mese / Questo anno / Sempre) */}
      <nav aria-label="Filtro periodo temporale" className="bg-surface-1 border border-border-subtle p-2 sm:px-4 sm:py-2.5 rounded-2xl shadow-subtle flex flex-col sm:flex-row items-center justify-between gap-3 select-none">
        {/* Gruppo Pillole Periodo */}
        <div className="flex items-center p-1 rounded-xl bg-surface-2 border border-border-subtle text-xs gap-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setPeriod('month')}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg font-bold text-xs transition-colors pressable ${
              period === 'month'
                ? 'bg-surface-1 text-primary-text shadow-subtle border border-border-subtle'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            Questo mese
          </button>
          <button
            type="button"
            onClick={() => setPeriod('year')}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg font-bold text-xs transition-colors pressable ${
              period === 'year'
                ? 'bg-surface-1 text-primary-text shadow-subtle border border-border-subtle'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            Questo anno
          </button>
          <button
            type="button"
            onClick={() => setPeriod('all')}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg font-bold text-xs transition-colors pressable ${
              period === 'all'
                ? 'bg-surface-1 text-primary-text shadow-subtle border border-border-subtle'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            Sempre
          </button>
        </div>

        {/* Dettaglio del periodo selezionato */}
        <div className="flex items-center gap-2 text-xs text-text-muted font-medium">
          <span className="capitalize text-text-main font-semibold">
            {period === 'month'
              ? format(now, 'MMMM yyyy', { locale: it })
              : period === 'year'
              ? `Anno ${currentYearISO}`
              : 'Storico Completo'}
          </span>
          <span>·</span>
          <span>
            {filteredTransactions.length} {filteredTransactions.length === 1 ? 'movimento' : 'movimenti'}
          </span>
        </div>
      </nav>

      {/* 3. SWITCHER TAB PER SMARTPHONE (Visibile solo sotto i 1024px) */}
      <div className="flex lg:hidden items-center p-1 bg-surface-1 border border-border-subtle rounded-2xl shadow-subtle select-none">
        <button
          type="button"
          onClick={() => setMobileViewTab('transactions')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors pressable ${
            mobileViewTab === 'transactions'
              ? 'bg-surface-2 text-text-main shadow-subtle border border-border-subtle'
              : 'text-text-muted hover:text-text-main'
          }`}
        >
          Spese & Movimenti ({filteredTransactions.length})
        </button>
        <button
          type="button"
          onClick={() => setMobileViewTab('chart')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors pressable ${
            mobileViewTab === 'chart'
              ? 'bg-surface-2 text-text-main shadow-subtle border border-border-subtle'
              : 'text-text-muted hover:text-text-main'
          }`}
        >
          Grafico & Categorie
        </button>
      </div>

      {/* 4. GRIGLIA A DUE SEZIONI AFFIANCATE (Desktop: Side-by-Side | Mobile: Attiva in base al tab) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* SEZIONE A: GRAFICO & CATEGORIE */}
        <section
          className={`${
            mobileViewTab === 'chart' ? 'block' : 'hidden'
          } lg:block lg:col-span-5 p-5 sm:p-6 rounded-3xl bg-surface-1 top-highlight shadow-card border border-border-subtle space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-text-main">
                Analisi per Categoria
              </h3>
              <p className="text-[11px] text-text-muted">
                {activeChartTab === 'expense' ? 'Ripartizione uscite' : 'Ripartizione entrate'}
              </p>
            </div>

            {/* Toggle Uscite / Entrate */}
            <div className="flex items-center p-0.5 bg-surface-2 rounded-xl border border-white/5 text-xs font-semibold select-none">
              <button
                type="button"
                onClick={() => setActiveChartTab('expense')}
                className={`px-3 py-1.5 rounded-lg transition-colors pressable ${
                  activeChartTab === 'expense'
                    ? 'bg-danger/15 text-danger font-bold shadow-subtle'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                Uscite
              </button>
              <button
                type="button"
                onClick={() => setActiveChartTab('income')}
                className={`px-3 py-1.5 rounded-lg transition-colors pressable ${
                  activeChartTab === 'income'
                    ? 'bg-success/15 text-success font-bold shadow-subtle'
                    : 'text-text-muted hover:text-text-main'
                }`}
              >
                Entrate
              </button>
            </div>
          </div>

          {/* Donut Chart con Swipe touch */}
          <div
            className="overflow-hidden touch-pan-y"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className="flex transition-transform duration-300 ease-out"
              style={{
                transform: activeChartTab === 'income' ? 'translateX(-100%)' : 'none'
              }}
            >
              <div className="w-full shrink-0">
                <DonutChart
                  items={expenseBreakdown}
                  totalCents={periodTotals.totalExpenseCents}
                  type="expense"
                />
              </div>
              <div className="w-full shrink-0">
                <DonutChart
                  items={incomeBreakdown}
                  totalCents={periodTotals.totalIncomeCents}
                  type="income"
                />
              </div>
            </div>
          </div>

          {/* Indicatori Swipe Dots */}
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveChartTab('expense')}
              className={`transition-[width,background-color] duration-200 rounded-full ${
                activeChartTab === 'expense'
                  ? 'w-6 h-1.5 bg-danger'
                  : 'w-1.5 h-1.5 bg-border-strong hover:bg-text-muted'
              }`}
              aria-label="Mostra grafico uscite"
            />
            <button
              type="button"
              onClick={() => setActiveChartTab('income')}
              className={`transition-[width,background-color] duration-200 rounded-full ${
                activeChartTab === 'income'
                  ? 'w-6 h-1.5 bg-success'
                  : 'w-1.5 h-1.5 bg-border-strong hover:bg-text-muted'
              }`}
              aria-label="Mostra grafico entrate"
            />
          </div>

          {/* Link rapido gestione categorie */}
          <div className="pt-2 border-t border-border-subtle text-center">
            <button
              type="button"
              onClick={() => setIsCategoriesOpen(true)}
              className="text-xs text-text-muted hover:text-text-main font-medium transition-colors"
            >
              Gestisci categorie personalizzate →
            </button>
          </div>
        </section>

        {/* SEZIONE B: SPESE & MOVIMENTI */}
        <section
          className={`${
            mobileViewTab === 'transactions' ? 'block' : 'hidden'
          } lg:block lg:col-span-7 space-y-3`}
        >
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-text-main">
                Elenco Movimenti
              </h3>
              {searchQuery && (
                <span className="text-[11px] font-semibold text-mod-portafoglio bg-mod-portafoglio/10 px-2 py-0.5 rounded-full border border-mod-portafoglio/20">
                  Filtro attivo
                </span>
              )}
            </div>
            <span className="text-xs text-text-muted font-medium">
              {filteredTransactions.length} {filteredTransactions.length === 1 ? 'registrazione' : 'registrazioni'}
            </span>
          </div>

          {/* Barra di ricerca per Nome Spesa o Categoria (attivata da lente Header) */}
          {(isSearchOpen || searchQuery) && (
            <div className="relative animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-text-muted absolute left-3.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca per nome spesa o categoria (es. Alimentari)..."
                  className="w-full pl-10 pr-9 py-2 rounded-xl bg-surface-1 border border-border-subtle hover:border-mod-portafoglio/40 focus:border-mod-portafoglio focus:ring-1 focus:ring-mod-portafoglio text-xs sm:text-sm text-text-main placeholder:text-text-muted transition-colors outline-none shadow-subtle"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                  }}
                  aria-label="Chiudi ricerca"
                  className="absolute right-2.5 p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-2 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {isLoadingTx ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 rounded-2xl" />
              <Skeleton className="h-16 rounded-2xl" />
              <Skeleton className="h-16 rounded-2xl" />
            </div>
          ) : filteredTransactions.length === 0 ? (
            searchQuery.trim() ? (
              <div className="p-8 rounded-3xl bg-surface-1 top-highlight shadow-card border border-border-subtle text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-surface-2 border border-white/5 flex items-center justify-center mx-auto text-text-muted">
                  <Search className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-text-main">
                    Nessun movimento trovato
                  </h4>
                  <p className="text-xs text-text-secondary mt-1 max-w-sm mx-auto">
                    Nessuna transazione corrisponde a &quot;{searchQuery}&quot; per titolo o categoria nel periodo selezionato.
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                  }}
                >
                  Azzera ricerca
                </Button>
              </div>
            ) : (
            <div className="p-8 rounded-3xl bg-surface-1 top-highlight shadow-card border border-border-subtle text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-surface-2 border border-white/5 flex items-center justify-center mx-auto text-text-muted">
                <Receipt className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-text-main">
                  Nessun movimento registrato
                </h4>
                <p className="text-xs text-text-secondary mt-1 max-w-sm mx-auto">
                  Non ci sono entrate o uscite registrate su {selectedAccount?.name}{' '}
                  {period === 'month'
                    ? `nel mese di ${format(now, 'MMMM yyyy', { locale: it })}`
                    : period === 'year'
                    ? `nell'anno ${currentYearISO}`
                    : 'in tutto lo storico'}
                  .
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingTx(null);
                  setIsAddTxOpen(true);
                }}
                icon={<Plus className="w-4 h-4" aria-hidden="true" />}
              >
                Aggiungi il primo movimento
              </Button>
            </div>
            )
          ) : (
            Object.keys(groupedTransactions).map((dateKey) => {
              const dayTxs = groupedTransactions[dateKey];
              return (
                <div key={dateKey} className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-text-muted uppercase tracking-wider block px-1">
                    {formatTxGroupDate(dateKey)}
                  </span>

                  <div className="rounded-2xl bg-surface-1 top-highlight shadow-card border border-border-subtle overflow-hidden divide-y divide-border-subtle">
                    {dayTxs.map((tx) => {
                      const isTransfer = tx.type === 'transfer';
                      const isOutgoingTransfer = isTransfer && tx.accountId === currentAccountId;
                      const isOutflow = tx.type === 'expense' || isOutgoingTransfer;
                      const catType = tx.type === 'income' ? 'income' : 'expense';
                      const catObj =
                        categoryMap.get(`${catType}:${tx.category}`) ??
                        categoryMap.get(`expense:${tx.category}`) ??
                        categoryMap.get(`income:${tx.category}`);

                      return (
                        <div
                          key={tx.id}
                          onClick={() => {
                            setEditingTx(tx);
                            setIsAddTxOpen(true);
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              setEditingTx(tx);
                              setIsAddTxOpen(true);
                            }
                          }}
                          className="p-3 sm:px-4 hover:bg-surface-2/60 flex items-center justify-between gap-3 cursor-pointer transition-colors select-none"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`p-2 rounded-xl shrink-0 border ${
                                isTransfer
                                  ? 'bg-primary/10 text-primary border-primary/20'
                                  : isOutflow
                                  ? 'bg-danger/10 text-danger border-danger/20'
                                  : 'bg-success/10 text-success border-success/20'
                              }`}
                            >
                              {isTransfer ? (
                                <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                              ) : isOutflow ? (
                                <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                              )}
                            </div>

                            <div className="min-w-0">
                              {(() => {
                                const displayName = tx.title?.trim() || tx.note?.trim();
                                if (displayName) {
                                  return (
                                    <>
                                      <h4 className="text-sm font-semibold text-text-main truncate">
                                        {displayName}
                                      </h4>
                                      <div className="flex items-center gap-1.5 mt-0.5">
                                        {catObj && (
                                          <span
                                            className="w-1.5 h-1.5 rounded-full shrink-0"
                                            style={{ backgroundColor: catObj.color }}
                                            aria-hidden="true"
                                          />
                                        )}
                                        <span className="text-xs text-text-muted truncate">
                                          {tx.category}
                                        </span>
                                        {tx.title && tx.note && tx.note.trim() !== tx.title.trim() && (
                                          <>
                                            <span className="text-text-muted text-[10px]">·</span>
                                            <span className="text-xs text-text-muted/80 truncate">
                                              {tx.note}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </>
                                  );
                                }
                                return (
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-semibold text-text-main truncate">
                                      {tx.category}
                                    </h4>
                                    {catObj && (
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: catObj.color }}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`text-sm font-bold font-mono tabular-nums block ${
                                isOutflow ? 'text-danger' : 'text-success'
                              }`}
                            >
                              {isOutflow ? '-' : '+'}
                              {formatCents(tx.amountCents)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
        </>
      )}

      {/* Modale Nuovo / Modifica Movimento */}
      {isAddTxOpen && (
        <Suspense fallback={null}>
          <AddTransactionSheet
            isOpen={isAddTxOpen}
            onClose={() => setIsAddTxOpen(false)}
            accounts={accounts}
            defaultAccountId={currentAccountId}
            categories={categories}
            existingTx={editingTx}
            initialType={initialTxType}
            onSave={handleSaveTx}
            onDelete={handleDeleteTx}
            onOpenManageCategories={() => {
              setIsAddTxOpen(false);
              setReturnToAddTx(true);
              setIsCategoriesOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* Modale Gestione Conti */}
      {isAccountsOpen && (
        <Suspense fallback={null}>
          <AccountsSheet
            isOpen={isAccountsOpen}
            onClose={() => setIsAccountsOpen(false)}
            accounts={activeAccounts}
            transactions={transactions}
            onSaveAccount={async (accData) => {
              if (!user) return;
              await saveAccount(user.uid, accData);
            }}
            onDeleteAccount={handleDeleteAccount}
          />
        </Suspense>
      )}

      {/* Modale Gestione Categorie */}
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

      {/* Floating Action Button (FAB) "+" in basso a destra */}
      {!isNoAccounts && (
        <button
          type="button"
          onClick={() => {
            setInitialTxType('expense');
            setEditingTx(null);
            setIsAddTxOpen(true);
          }}
          aria-label="Nuovo Movimento"
          className="fixed safe-bottom-fab z-30 p-3.5 sm:p-4 rounded-2xl bg-primary hover:bg-primary-hover text-on-primary shadow-xl hover:shadow-2xl transition-colors flex items-center justify-center pressable focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
