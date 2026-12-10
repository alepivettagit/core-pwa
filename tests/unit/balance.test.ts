import { describe, it, expect } from 'vitest';
import {
  calculateAccountBalance,
  calculateTotalNetWorth,
  calculateMonthlyTotals,
  calculateCategoryBreakdown,
} from '../../src/modules/portafoglio/balance';
import { Account, Transaction } from '../../src/modules/portafoglio/types';

describe('balance calculations', () => {
  const accountBanca: Account = {
    id: 'acc_banca',
    name: 'Conto Intesa',
    type: 'corrente',
    initialBalanceCents: 100000, // 1.000,00 €
    archived: false,
    createdAt: 1000,
  };

  const accountContanti: Account = {
    id: 'acc_contanti',
    name: 'Portafoglio Contanti',
    type: 'contanti',
    initialBalanceCents: 5000, // 50,00 €
    archived: false,
    createdAt: 1000,
  };

  const accountArchived: Account = {
    id: 'acc_old',
    name: 'Vecchio Conto',
    type: 'carta',
    initialBalanceCents: 2000, // 20,00 €
    archived: true,
    createdAt: 1000,
  };

  const transactions: Transaction[] = [
    // Spesa da 25 € dal conto Banca
    {
      id: 'tx_1',
      accountId: 'acc_banca',
      type: 'expense',
      amountCents: 2500,
      category: 'Spesa e Cibo',
      date: '2026-11-20',
      createdAt: 1001,
    },
    // Entrata da 1.500 € sul conto Banca
    {
      id: 'tx_2',
      accountId: 'acc_banca',
      type: 'income',
      amountCents: 150000,
      category: 'Stipendio',
      date: '2026-11-21',
      createdAt: 1002,
    },
    // Trasferimento di 100 € da Banca a Contanti
    {
      id: 'tx_3',
      accountId: 'acc_banca',
      type: 'transfer',
      transferToAccountId: 'acc_contanti',
      amountCents: 10000,
      category: 'Trasferimento',
      date: '2026-11-22',
      createdAt: 1003,
    },
    // Spesa da 15 € in contanti
    {
      id: 'tx_4',
      accountId: 'acc_contanti',
      type: 'expense',
      amountCents: 1500,
      category: 'Ristoranti & Bar',
      date: '2026-11-22',
      createdAt: 1004,
    },
  ];

  it('calcola correttamente il saldo del singolo conto considerando entrate, spese e trasferimenti', () => {
    // Banca: 1.000 - 25 + 1.500 - 100 = 2.375,00 € (237.500 centesimi)
    const balanceBanca = calculateAccountBalance(accountBanca, transactions);
    expect(balanceBanca).toBe(237500);

    // Contanti: 50 + 100 - 15 = 135,00 € (13.500 centesimi)
    const balanceContanti = calculateAccountBalance(accountContanti, transactions);
    expect(balanceContanti).toBe(13500);
  });

  it('calcola il patrimonio totale consolidato escludendo i conti archiviati', () => {
    // Totale = 237.500 (Banca) + 13.500 (Contanti) = 251.000 centesimi (2.510,00 €)
    const total = calculateTotalNetWorth([accountBanca, accountContanti, accountArchived], transactions);
    expect(total).toBe(251000);
  });

  it('esclude rigorosamente i trasferimenti interni dai totali mensili di entrate e uscite', () => {
    const totals = calculateMonthlyTotals(transactions, '2026-11');

    // Entrate: solo Stipendio (1.500 € = 150.000 cents)
    expect(totals.totalIncomeCents).toBe(150000);

    // Spese: Spesa e Cibo (25 €) + Ristoranti (15 €) = 40 € (4.000 cents)
    expect(totals.totalExpenseCents).toBe(4000);

    // Margine netto: 150.000 - 4.000 = 146.000 cents
    expect(totals.netMarginCents).toBe(146000);
  });

  it('calcola correttamente le percentuali del breakdown delle categorie', () => {
    const breakdown = calculateCategoryBreakdown(transactions, '2026-11');

    expect(breakdown).toHaveLength(2);
    // Spesa totale = 40 €
    // Spesa e Cibo = 25 € -> 63% (arrotondato)
    // Ristoranti = 15 € -> 38% (arrotondato)
    expect(breakdown[0].category).toBe('Spesa e Cibo');
    expect(breakdown[0].totalCents).toBe(2500);
    expect(breakdown[1].category).toBe('Ristoranti & Bar');
    expect(breakdown[1].totalCents).toBe(1500);
  });

  it('calcola correttamente il breakdown per le categorie di entrata', () => {
    const incomeBreakdown = calculateCategoryBreakdown(transactions, '2026-11', undefined, 'income');

    expect(incomeBreakdown).toHaveLength(1);
    expect(incomeBreakdown[0].category).toBe('Stipendio');
    expect(incomeBreakdown[0].totalCents).toBe(150000);
    expect(incomeBreakdown[0].percentage).toBe(100);
  });

  it('distingue categorie omonime tra uscite ed entrate nel calcolo colori del breakdown', () => {
    const customCategories = [
      { name: 'Altro', type: 'expense' as const, color: '#111111' },
      { name: 'Altro', type: 'income' as const, color: '#222222' },
    ];
    const txs: Transaction[] = [
      {
        id: 't1',
        accountId: 'acc_banca',
        type: 'expense',
        amountCents: 1000,
        category: 'Altro',
        date: '2026-11-20',
        createdAt: 1,
      },
      {
        id: 't2',
        accountId: 'acc_banca',
        type: 'income',
        amountCents: 2000,
        category: 'Altro',
        date: '2026-11-20',
        createdAt: 2,
      },
    ];

    const exp = calculateCategoryBreakdown(txs, '2026-11', undefined, 'expense', customCategories);
    const inc = calculateCategoryBreakdown(txs, '2026-11', undefined, 'income', customCategories);

    expect(exp[0].color).toBe('#111111');
    expect(inc[0].color).toBe('#222222');
  });
});
