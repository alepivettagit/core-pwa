import { describe, expect, it } from 'vitest';
import { parseReceiptAiResponse } from '../../src/modules/portafoglio/geminiReceiptService';
import { PRESET_CATEGORIES } from '../../src/modules/portafoglio/types';

describe('parseReceiptAiResponse', () => {
  it('estrae correttamente uno scontrino spesa con importo decimale e categoria', () => {
    const raw = JSON.stringify({
      type: 'expense',
      total: 42.85,
      merchant: 'Esselunga',
      date: '2026-11-26',
      category: 'Spesa e Cibo',
      items_summary: 'Latte, pasta, verdura',
    });

    expect(parseReceiptAiResponse(raw, PRESET_CATEGORIES)).toEqual({
      type: 'expense',
      amountCents: 4285,
      title: 'Esselunga',
      date: '2026-11-26',
      category: 'Spesa e Cibo',
      note: 'Latte, pasta, verdura',
    });
  });

  it('riconosce uno screenshot di pagamento ricevuto (entrata) anche con virgola e wrapper markdown', () => {
    const raw = `\`\`\`json
    {
      "type": "income",
      "total": "15,50 €",
      "merchant": "Satispay - Marco",
      "date": "2026-11-25",
      "category": "Bonifico / Rimborso",
      "items_summary": "Quota pizza ricevuta"
    }
    \`\`\``;

    expect(parseReceiptAiResponse(raw, PRESET_CATEGORIES)).toEqual({
      type: 'income',
      amountCents: 1550,
      title: 'Satispay - Marco',
      date: '2026-11-25',
      category: 'Bonifico / Rimborso',
      note: 'Quota pizza ricevuta',
    });
  });

  it('converte date italiane GG/MM/AA e GG/MM/AAAA e applica fallback sicuro su categoria/data invalida', () => {
    const italianReceipt = JSON.stringify({
      type: 'expense',
      total: 69,
      merchant: 'Trattoria Il Gabbiano',
      date: '06/02/16',
      category: 'Ristoranti & Bar',
      items_summary: 'Menu Carta, Gnocchi rosa, Stinco',
    });

    expect(parseReceiptAiResponse(italianReceipt, PRESET_CATEGORIES)).toEqual({
      type: 'expense',
      amountCents: 6900,
      title: 'Trattoria Il Gabbiano',
      date: '2016-02-06',
      category: 'Ristoranti & Bar',
      note: 'Menu Carta, Gnocchi rosa, Stinco',
    });

    const invalidDateAndCategory = JSON.stringify({
      type: 'expense',
      total: null,
      merchant: 'Bar Centrale',
      date: '31/02/2026',
      category: 'Categoria Inesistente',
      items_summary: null,
    });

    const parsed = parseReceiptAiResponse(invalidDateAndCategory, PRESET_CATEGORIES);
    expect(parsed.type).toBe('expense');
    expect(parsed.amountCents).toBeUndefined();
    expect(parsed.date).toBeUndefined();
    expect(parsed.title).toBe('Bar Centrale');
    expect(parsed.category).toBe('Spesa e Cibo');
  });
});
