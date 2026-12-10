/**
 * Tipologie di conto supportate.
 */
export type AccountType = 'corrente' | 'contanti' | 'carta' | 'risparmi';

/**
 * Conto finanziario memorizzato in /users/{uid}/accounts/{id}.
 */
export interface Account {
  id: string;
  name: string;
  type?: AccountType;
  initialBalanceCents: number; // Saldo di partenza in centesimi
  archived?: boolean;          // Opzionale (retrocompatibilità)
  createdAt: number;
}

/**
 * Tipologie di movimento.
 */
export type TransactionType = 'expense' | 'income' | 'transfer';

/**
 * Singola transazione memorizzata in /users/{uid}/transactions/{id}.
 */
export interface Transaction {
  id: string;
  accountId: string;                    // Conto sorgente
  type: TransactionType;
  amountCents: number;                  // Sempre intero positivo in centesimi
  category: string;                     // Es. 'Spesa e Cibo', 'Stipendio'
  title?: string;                        // Nome descrittivo es. 'Spesa Esselunga', 'Cena sushi'
  date: string;                         // 'YYYY-MM-DD'
  note?: string;
  transferToAccountId?: string;         // Obbligatorio solo se type == 'transfer'
  createdAt: number;
}

/**
 * Categoria con colore e icona.
 */
export interface CategoryConfig {
  name: string;
  color: string;
  type: 'expense' | 'income';
}

export const PRESET_CATEGORIES: CategoryConfig[] = [
  // Categorie di Spesa
  { name: 'Spesa e Cibo', color: '#E8C55A', type: 'expense' },
  { name: 'Ristoranti & Bar', color: '#E5737B', type: 'expense' },
  { name: 'Trasporti & Auto', color: '#6EB5C9', type: 'expense' },
  { name: 'Casa & Bollette', color: '#E89B6C', type: 'expense' },
  { name: 'Svago & Tempo Libero', color: '#C88EA7', type: 'expense' },
  { name: 'Shopping', color: '#5BB5A8', type: 'expense' },
  { name: 'Salute & Cura', color: '#6BC492', type: 'expense' },
  { name: 'Altro', color: '#827B6D', type: 'expense' },

  // Categorie di Entrata
  { name: 'Stipendio', color: '#6BC492', type: 'income' },
  { name: 'Bonifico / Rimborso', color: '#6EB5C9', type: 'income' },
  { name: 'Regalo', color: '#E8C55A', type: 'income' },
  { name: 'Investimenti', color: '#C88EA7', type: 'income' },
  { name: 'Altro', color: '#827B6D', type: 'income' },
];
