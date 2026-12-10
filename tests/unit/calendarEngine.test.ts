import { describe, it, expect } from 'vitest';
import {
  getMondayOfWeek,
  getSundayOfWeek,
  getWeekDays,
  getWeekNumber,
  formatWeekRange,
  shiftWeek,
  sortEventsChronologically,
} from '../../src/modules/impegni/calendarEngine';
import { AgendaEvent } from '../../src/modules/impegni/types';

describe('calendarEngine', () => {
  it('restituisce 7 giorni iniziando sempre da Lunedì e terminando con Domenica', () => {
    const testDate = new Date(2026, 10, 23); // 23 Novembre 2026 (Lunedì)
    const days = getWeekDays(testDate);

    expect(days).toHaveLength(7);
    expect(days[0].dayName).toBe('Lunedì');
    expect(days[6].dayName).toBe('Domenica');
    expect(days[0].dateISO).toBe('2026-11-23');
    expect(days[6].dateISO).toBe('2026-11-29');
  });

  it('gestisce correttamente la transizione dell\'ora legale di fine Marzo (DST forward)', () => {
    // Ultima domenica di marzo: 29 Marzo 2026
    const dstDate = new Date(2026, 2, 29);
    const monday = getMondayOfWeek(dstDate);
    const sunday = getSundayOfWeek(dstDate);

    const days = getWeekDays(dstDate);
    expect(days).toHaveLength(7);
    expect(days[0].dateISO).toBe('2026-03-23');
    expect(days[6].dateISO).toBe('2026-03-29');
    expect(monday.getDate()).toBe(23);
    expect(sunday.getDate()).toBe(29);
  });

  it('gestisce correttamente la transizione dell\'ora solare di fine Ottobre (DST backward)', () => {
    // Ultima domenica di ottobre: 25 Ottobre 2026
    const dstDate = new Date(2026, 9, 25);
    const days = getWeekDays(dstDate);

    expect(days).toHaveLength(7);
    expect(days[0].dateISO).toBe('2026-10-19');
    expect(days[6].dateISO).toBe('2026-10-25');
  });

  it('gestisce correttamente il passaggio d\'anno a cavallo della settimana (es. Dicembre -> Gennaio)', () => {
    // 31 Dicembre 2026 è un Giovedì
    const endOfYear = new Date(2026, 11, 31);
    const days = getWeekDays(endOfYear);

    expect(days).toHaveLength(7);
    expect(days[0].dateISO).toBe('2026-12-28'); // Lunedì in Dicembre
    expect(days[3].dateISO).toBe('2026-12-31'); // Giovedì in Dicembre
    expect(days[4].dateISO).toBe('2027-01-01'); // Venerdì in Gennaio
    expect(days[6].dateISO).toBe('2027-01-03'); // Domenica in Gennaio
  });

  it('calcola correttamente i numeri di settimana ISO', () => {
    const date1 = new Date(2026, 0, 5); // Prima settimana completa di Gennaio 2026
    expect(getWeekNumber(date1)).toBe(2);

    const formatStr = formatWeekRange(new Date(2026, 10, 23));
    expect(formatStr).toContain('Novembre 2026');
  });

  it('sposta correttamente la settimana avanti e indietro garantendo un giorno valido per il selettore mobile', () => {
    const start = new Date(2026, 10, 24); // Martedì 24 Novembre 2026
    const nextWeekDate = shiftWeek(start, 1);
    const nextDays = getWeekDays(nextWeekDate);

    expect(nextDays[0].dateISO).toBe('2026-11-30'); // Lunedì della settimana successiva
    expect(nextDays.some((d) => d.dateISO === '2026-12-01')).toBe(true);

    const prevWeekDate = shiftWeek(start, -1);
    const prevDays = getWeekDays(prevWeekDate);
    expect(prevDays[0].dateISO).toBe('2026-11-16');
  });

  describe('sortEventsChronologically', () => {
    it('ordina fedelmente lo scenario reale dell\'utente: Mattina (senza orario) prima di Pomeriggio (15:00) prima di Sera (21:01)', () => {
      const rawEvents: AgendaEvent[] = [
        { id: '1', dateISO: '2026-11-23', slot: 'pome', time: '15:00', title: 'Studio con cec' },
        { id: '2', dateISO: '2026-11-23', slot: 'mattina', title: 'Uni' },
        { id: '3', dateISO: '2026-11-23', slot: 'sera', time: '21:01', title: 'nanne' },
      ];

      const sorted = sortEventsChronologically(rawEvents);
      expect(sorted.map((e) => e.title)).toEqual(['Uni', 'Studio con cec', 'nanne']);
    });

    it('all\'interno della stessa fascia oraria ordina per orario crescente', () => {
      const events: AgendaEvent[] = [
        { id: '1', dateISO: '2026-11-23', slot: 'mattina', time: '11:00', title: 'Dentista' },
        { id: '2', dateISO: '2026-11-23', slot: 'mattina', time: '08:30', title: 'Corsa' },
        { id: '3', dateISO: '2026-11-23', slot: 'mattina', title: 'Colazione con calma' },
      ];

      const sorted = sortEventsChronologically(events);
      expect(sorted.map((e) => e.title)).toEqual([
        'Corsa',
        'Dentista',
        'Colazione con calma',
      ]);
    });
  });
});
