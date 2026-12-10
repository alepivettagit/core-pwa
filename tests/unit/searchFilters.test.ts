import { describe, it, expect } from 'vitest';

describe('Search Filters Logic', () => {
  describe('Liste search filtering', () => {
    const sampleLists = [
      { code: 'AB12CD', name: 'Spesa Esselunga', members: ['u1'] },
      { code: 'XY98ZT', name: 'To do Casa', members: ['u1', 'u2'] },
      { code: 'MK44PP', name: 'Viaggio Barcellona', members: ['u1'] },
    ];

    const filterLists = (lists: typeof sampleLists, query: string) => {
      if (!query.trim()) return lists;
      const q = query.toLowerCase().trim();
      return lists.filter(
        (l) => l.name.toLowerCase().includes(q) || l.code.toLowerCase().includes(q)
      );
    };

    it('restituisce tutte le liste con query vuota', () => {
      expect(filterLists(sampleLists, '')).toHaveLength(3);
      expect(filterLists(sampleLists, '   ')).toHaveLength(3);
    });

    it('filtra per nome lista (case-insensitive)', () => {
      const res = filterLists(sampleLists, 'spesa');
      expect(res).toHaveLength(1);
      expect(res[0].name).toBe('Spesa Esselunga');

      const resTodo = filterLists(sampleLists, 'TO DO');
      expect(resTodo).toHaveLength(1);
      expect(resTodo[0].name).toBe('To do Casa');
    });

    it('filtra per codice lista a 6 caratteri', () => {
      const res = filterLists(sampleLists, 'xy98');
      expect(res).toHaveLength(1);
      expect(res[0].code).toBe('XY98ZT');

      const resExact = filterLists(sampleLists, 'MK44PP');
      expect(resExact).toHaveLength(1);
      expect(resExact[0].name).toBe('Viaggio Barcellona');
    });

    it('restituisce array vuoto se non ci sono corrispondenze', () => {
      expect(filterLists(sampleLists, 'nonexistent')).toHaveLength(0);
    });
  });

  describe('Portafoglio transactions search filtering', () => {
    const sampleTransactions = [
      { id: '1', title: 'Spesa settimanale', category: 'Spesa e Cibo', note: 'Frutta e verdura' },
      { id: '2', title: 'Stipendio mensile', category: 'Stipendio', note: 'Azienda XYZ' },
      { id: '3', title: 'Cena fuori', category: 'Ristoranti e Bar', note: 'Pizzeria con amici' },
      { id: '4', title: 'Benzina Eni', category: 'Trasporti', note: 'Pieno auto' },
    ];

    const filterTransactions = (txs: typeof sampleTransactions, query: string) => {
      if (!query.trim()) return txs;
      const q = query.toLowerCase().trim();
      return txs.filter((tx) => {
        const matchesTitle = tx.title ? tx.title.toLowerCase().includes(q) : false;
        const matchesCategory = tx.category ? tx.category.toLowerCase().includes(q) : false;
        const matchesNote = tx.note ? tx.note.toLowerCase().includes(q) : false;
        return matchesTitle || matchesCategory || matchesNote;
      });
    };

    it('trova per titolo movimento', () => {
      const res = filterTransactions(sampleTransactions, 'benzina');
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe('4');
    });

    it('trova per nome categoria anche con titolo differente', () => {
      // "Ristoranti e Bar" trova "Cena fuori"
      const res = filterTransactions(sampleTransactions, 'ristoranti');
      expect(res).toHaveLength(1);
      expect(res[0].title).toBe('Cena fuori');

      // "Trasporti" trova "Benzina Eni"
      const resTrasporti = filterTransactions(sampleTransactions, 'trasporti');
      expect(resTrasporti).toHaveLength(1);
      expect(resTrasporti[0].title).toBe('Benzina Eni');
    });

    it('trova per nota/dettagli aggiuntivi', () => {
      const res = filterTransactions(sampleTransactions, 'amici');
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe('3');
    });
  });
});
