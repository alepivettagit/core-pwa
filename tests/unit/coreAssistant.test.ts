import { describe, it, expect } from 'vitest';
import {
  CoreParseContext,
  findMatchingAgendaEvent,
  findMatchingListItem,
  findMatchingTransaction,
  parseCoreAssistantResponse
} from '../../src/core/lib/coreAssistantService';
import { ListItem } from '../../src/modules/liste/types';
import { Transaction } from '../../src/modules/portafoglio/types';
import { AgendaEvent } from '../../src/modules/impegni/types';

const baseCtx: CoreParseContext = {
  todayISO: '2026-11-27',
  accounts: [
    { id: 'acc-cash', name: 'Contanti', initialBalanceCents: 10000, type: 'contanti', createdAt: 1 },
    { id: 'acc-card', name: 'Carta Banco', initialBalanceCents: 50000, type: 'carta', createdAt: 2 },
  ],
  categories: [
    { name: 'Spesa e Cibo', type: 'expense', color: '#EAB308' },
    { name: 'Ristoranti & Bar', type: 'expense', color: '#EC4899' },
    { name: 'Stipendio', type: 'income', color: '#22C55E' },
  ],
  lists: [
    {
      code: 'SPESA1',
      name: 'Spesa',
      createdBy: 'u1',
      members: ['u1'],
      memberInfo: { u1: { nickname: 'Ale' } },
      createdAt: 1,
    },
    {
      code: 'CASA02',
      name: 'Casa',
      createdBy: 'u1',
      members: ['u1'],
      memberInfo: { u1: { nickname: 'Ale' } },
      createdAt: 2,
    },
  ],
  pinnedList: {
    code: 'SPESA1',
    name: 'Spesa',
    createdBy: 'u1',
    members: ['u1'],
    memberInfo: { u1: { nickname: 'Ale' } },
    createdAt: 1,
  },
};

describe('parseCoreAssistantResponse', () => {
  it('interpreta una spesa con importo, categoria reale e conto associato', () => {
    const raw = JSON.stringify({
      actions: [
        {
          kind: 'transaction',
          txType: 'expense',
          amountEur: 18.5,
          title: 'Esselunga',
          category: 'Spesa e cibo',
          accountName: 'carta',
          dateISO: null,
        },
      ],
    });

    const parsed = parseCoreAssistantResponse(raw, baseCtx);
    expect(parsed).toEqual([
      {
        kind: 'transaction',
        txType: 'expense',
        amountCents: 1850,
        title: 'Esselunga',
        category: 'Spesa e Cibo',
        accountId: 'acc-card',
        accountName: 'Carta Banco',
        dateISO: '2026-11-27',
      },
    ]);
  });

  it('interpreta un impegno con data, orario normalizzato e fascia dedotta', () => {
    const raw = JSON.stringify({
      actions: [
        {
          kind: 'agenda',
          title: 'Dentista',
          dateISO: '2026-11-28',
          slot: null,
          time: '16:30',
        },
      ],
    });

    const parsed = parseCoreAssistantResponse(raw, baseCtx);
    expect(parsed).toEqual([
      {
        kind: 'agenda',
        title: 'Dentista',
        dateISO: '2026-11-28',
        slot: 'pome',
        time: '16:30',
      },
    ]);
  });

  it('interpreta più voci su una lista esistente o sulla predefinita', () => {
    const raw = JSON.stringify({
      actions: [
        {
          kind: 'list_items',
          listName: 'spesa',
          items: ['Latte', 'Caffè'],
        },
      ],
    });

    const parsed = parseCoreAssistantResponse(raw, baseCtx);
    expect(parsed).toEqual([
      {
        kind: 'list_items',
        listCode: 'SPESA1',
        listName: 'Spesa',
        items: ['Latte', 'Caffè'],
      },
    ]);
  });

  it('interpreta una rilevazione peso e scarta azioni non valide', () => {
    const raw = JSON.stringify({
      actions: [
        {
          kind: 'body_metric',
          weightKg: 78.4,
          dateISO: '2026-11-27',
        },
        {
          kind: 'transaction',
          amountEur: -10,
          title: 'Invalido',
        },
      ],
    });

    const parsed = parseCoreAssistantResponse(raw, baseCtx);
    expect(parsed).toEqual([
      {
        kind: 'body_metric',
        weightKg: 78.4,
        dateISO: '2026-11-27',
      },
    ]);
  });

  it('interpreta spunta lista e annullamento transazione / impegno', () => {
    const raw = JSON.stringify({
      actions: [
        {
          kind: 'complete_list_items',
          listName: null,
          items: ['gelato', 'caffe'],
        },
        {
          kind: 'delete_transaction',
          title: 'Esselunga',
          txType: 'expense',
          amountEur: 18,
          isLatest: false,
        },
        {
          kind: 'delete_agenda',
          title: 'dentista',
          dateISO: '2026-11-28',
          slot: 'pome',
        },
      ],
    });

    const parsed = parseCoreAssistantResponse(raw, baseCtx);
    expect(parsed).toEqual([
      {
        kind: 'complete_list_items',
        listCode: 'SPESA1',
        listName: 'Spesa',
        explicitListSpecified: false,
        items: ['gelato', 'caffe'],
      },
      {
        kind: 'delete_transaction',
        title: 'Esselunga',
        txType: 'expense',
        amountCents: 1800,
      },
      {
        kind: 'delete_agenda',
        title: 'dentista',
        dateISO: '2026-11-28',
        slot: 'pome',
      },
    ]);
  });
});

describe('coreAssistant deterministic matchers', () => {
  it('trova voci non spuntate ignorando accenti e già completate', () => {
    const items: ListItem[] = [
      { id: '1', text: 'Gelato', checked: true, addedBy: 'Ale', createdAt: 1, deleted: false },
      { id: '2', text: 'Caffè decaffeinato', checked: false, addedBy: 'Ale', createdAt: 2, deleted: false },
      { id: '3', text: 'Latte parzialmente scremato', checked: false, addedBy: 'Ale', createdAt: 3, deleted: false },
    ];

    expect(findMatchingListItem(items, 'gelato')).toBeUndefined();
    expect(findMatchingListItem(items, 'caffe')?.id).toBe('2');
    expect(findMatchingListItem(items, 'latte')?.id).toBe('3');
  });

  it('trova ultima spesa o spesa specifica in Portafoglio senza falsi positivi', () => {
    const txs: Transaction[] = [
      {
        id: 'tx-1',
        accountId: 'acc-card',
        type: 'expense',
        amountCents: 1800,
        category: 'Spesa e Cibo',
        title: 'Esselunga',
        date: '2026-11-26',
        createdAt: 100,
      },
      {
        id: 'tx-2',
        accountId: 'acc-cash',
        type: 'expense',
        amountCents: 250,
        category: 'Ristoranti & Bar',
        title: 'Caffè',
        date: '2026-11-27',
        createdAt: 200,
      },
    ];

    expect(findMatchingTransaction(txs, { txType: 'expense', isLatest: true })?.id).toBe('tx-2');
    expect(
      findMatchingTransaction(txs, { title: 'esselunga', amountCents: 1800 })?.id
    ).toBe('tx-1');
    expect(findMatchingTransaction(txs, { title: 'pizzeria' })).toBeUndefined();
  });

  it('trova impegni per data, fascia e titolo', () => {
    const events: AgendaEvent[] = [
      { id: 'e1', dateISO: '2026-11-27', slot: 'mattina', title: 'Tutorato strutture', updatedAt: 1 },
      { id: 'e2', dateISO: '2026-11-28', slot: 'pome', title: 'Dentista controllo', time: '16:30', updatedAt: 2 },
    ];

    expect(
      findMatchingAgendaEvent(events, { title: 'dentista', dateISO: '2026-11-28' })?.id
    ).toBe('e2');
    expect(findMatchingAgendaEvent(events, { title: 'palestra' })).toBeUndefined();
  });
});
