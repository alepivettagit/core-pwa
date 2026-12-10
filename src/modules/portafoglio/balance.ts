import { Account, Transaction, PRESET_CATEGORIES, CategoryConfig } from './types';

/**
 * Calcola in tempo reale il saldo esatto di uno specifico conto.
 * Il saldo non viene mai salvato staticamente nel database per evitare disallineamenti di concorrenza:
 * Saldo = Saldo Iniziale + Entrate - Spese - Trasferimenti in uscita + Trasferimenti in entrata.
 * 
 * @param {Account} account Il conto da calcolare
 * @param {Transaction[]} transactions Tutte le transazioni registrate
 * @returns {number} Saldo risultante in centesimi
 */
export function calculateAccountBalance(account: Account, transactions: Transaction[]): number {
  let balance = account.initialBalanceCents;

  for (const tx of transactions) {
    if (tx.accountId === account.id) {
      if (tx.type === 'expense') {
        balance -= tx.amountCents;
      } else if (tx.type === 'income') {
        balance += tx.amountCents;
      } else if (tx.type === 'transfer') {
        balance -= tx.amountCents;
      }
    }

    // Se il conto è la destinazione di un trasferimento interno
    if (tx.type === 'transfer' && tx.transferToAccountId === account.id) {
      balance += tx.amountCents;
    }
  }

  return balance;
}

/**
 * Calcola il patrimonio totale consolidato sommando i saldi di tutti i conti non archiviati.
 */
export function calculateTotalNetWorth(accounts: Account[], transactions: Transaction[]): number {
  const activeAccounts = accounts.filter((a) => !a.archived);
  let total = 0;

  for (const acc of activeAccounts) {
    total += calculateAccountBalance(acc, transactions);
  }

  return total;
}

export interface MonthlyTotals {
  totalIncomeCents: number;
  totalExpenseCents: number;
  netMarginCents: number;
}

/**
 * Calcola il riepilogo finanziario per il periodo selezionato (Entrate, Uscite, Margine Netto).
 * I trasferimenti interni tra conti vengono ESCLUSI dal conteggio delle spese/entrate,
 * poiché rappresentano un semplice spostamento di liquidità e non un costo reale.
 * 
 * @param {Transaction[]} transactions Tutte le transazioni
 * @param {string} [periodFilter] Prefisso temporale: 'YYYY-MM' (mese), 'YYYY' (anno), o '' (sempre)
 * @param {string} [filterAccountId] Opzionale: calcola solo per uno specifico conto
 */
export function calculateMonthlyTotals(
  transactions: Transaction[],
  periodFilter?: string,
  filterAccountId?: string
): MonthlyTotals {
  let income = 0;
  let expense = 0;

  for (const tx of transactions) {
    if (periodFilter && !tx.date.startsWith(periodFilter)) continue;

    // Se è attivo un filtro per conto
    if (filterAccountId) {
      if (tx.accountId !== filterAccountId && tx.transferToAccountId !== filterAccountId) {
        continue;
      }
    }

    if (tx.type === 'income') {
      income += tx.amountCents;
    } else if (tx.type === 'expense') {
      expense += tx.amountCents;
    }
    // I trasferimenti ('transfer') non alterano entrate né uscite di spesa mensili
  }

  return {
    totalIncomeCents: income,
    totalExpenseCents: expense,
    netMarginCents: income - expense,
  };
}

export interface CategoryBreakdownItem {
  category: string;
  totalCents: number;
  percentage: number; // 0 - 100
  color: string;
}

/**
 * Raggruppa le spese o le entrate del periodo per categoria e ne calcola la percentuale sul totale.
 * 
 * @param {Transaction[]} transactions Tutte le transazioni
 * @param {string} [periodFilter] Prefisso temporale: 'YYYY-MM' (mese), 'YYYY' (anno), o '' (sempre)
 * @param {string} [filterAccountId] Opzionale: calcola solo per uno specifico conto
 * @param {'expense' | 'income'} [type] Spese o entrate
 * @param {CategoryConfig[]} [customCategories] Categorie personalizzate
 */
export function calculateCategoryBreakdown(
  transactions: Transaction[],
  periodFilter?: string,
  filterAccountId?: string,
  type: 'expense' | 'income' = 'expense',
  customCategories?: CategoryConfig[]
): CategoryBreakdownItem[] {
  const categoryTotals: Record<string, number> = {};
  let totalCents = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    if (periodFilter && !tx.date.startsWith(periodFilter)) continue;

    if (filterAccountId && tx.accountId !== filterAccountId) {
      continue;
    }

    categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + tx.amountCents;
    totalCents += tx.amountCents;
  }

  if (totalCents === 0) return [];

  const allCategories = customCategories && customCategories.length > 0 ? customCategories : PRESET_CATEGORIES;

  const items: CategoryBreakdownItem[] = Object.entries(categoryTotals).map(([catName, cents]) => {
    const preset =
      allCategories.find((c) => c.type === type && c.name === catName) ??
      allCategories.find((c) => c.name === catName);
    const defaultColor = type === 'income' ? '#6BC492' : '#827B6D';
    const color = preset ? preset.color : defaultColor;
    const percentage = Math.round((cents / totalCents) * 100);

    return {
      category: catName,
      totalCents: cents,
      percentage,
      color,
    };
  });

  // Ordina per importo decrescente (le categorie con importo maggiore per prime)
  return items.sort((a, b) => b.totalCents - a.totalCents);
}
