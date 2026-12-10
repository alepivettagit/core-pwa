import { describe, expect, it } from 'vitest';
import { expandEventsForRange } from '../../src/modules/impegni/calendarEngine';
import {
  computeNotificationTimestamp,
  formatNotificationLeadLabel,
} from '../../src/modules/impegni/impegniNotifications';
import { AgendaEvent } from '../../src/modules/impegni/types';

describe('expandEventsForRange', () => {
  it('espande eventi once, daily, weekly, monthly (con clamp a fine mese) e yearly', () => {
    const events: AgendaEvent[] = [
      { id: 'once-1', dateISO: '2026-11-28', slot: 'mattina', title: 'Singolo' },
      { id: 'daily-1', dateISO: '2026-11-27', slot: 'sera', title: 'Integratori', repeat: 'daily' },
      { id: 'weekly-1', dateISO: '2026-11-23', slot: 'pome', title: 'Palestra', repeat: 'weekly' },
      { id: 'monthly-31', dateISO: '2026-10-31', slot: 'mattina', title: 'Affitto', repeat: 'monthly' },
      { id: 'yearly-leap', dateISO: '2024-02-29', slot: 'mattina', title: 'Compleanno', repeat: 'yearly' },
    ];

    const weekRes = expandEventsForRange(events, '2026-11-23', '2026-11-30');

    expect(weekRes.filter((e) => e.id === 'once-1')).toHaveLength(1);
    // Dal 27 al 30 inclusi = 4 giorni
    expect(weekRes.filter((e) => e.id === 'daily-1').map((e) => e.dateISO)).toEqual([
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
    ]);
    // Lunedì 23 e lunedì 30
    expect(weekRes.filter((e) => e.id === 'weekly-1').map((e) => e.dateISO)).toEqual([
      '2026-11-23',
      '2026-11-30',
    ]);
    // 31 -> 30 novembre
    expect(weekRes.filter((e) => e.id === 'monthly-31').map((e) => e.dateISO)).toEqual([
      '2026-11-30',
    ]);
    expect(weekRes.find((e) => e.id === 'monthly-31')?.originDateISO).toBe('2026-10-31');

    // Yearly 29 feb in anno non bisestile -> 28 feb
    const febRes = expandEventsForRange(events, '2026-02-27', '2026-03-01');
    expect(febRes.filter((e) => e.id === 'yearly-leap').map((e) => e.dateISO)).toEqual([
      '2026-02-28',
    ]);
  });
});

describe('impegniNotifications', () => {
  it('calcola correttamente il timestamp di notifica sottraendo i minuti di anticipo', () => {
    const evt: AgendaEvent = {
      id: 'n1',
      dateISO: '2026-11-28',
      slot: 'pome',
      time: '16:30',
      title: 'Dentista',
      notifyEnabled: true,
      notifyMinutesBefore: 30,
    };

    const ts = computeNotificationTimestamp(evt);
    const expected = new Date(2026, 10, 28, 16, 0, 0, 0).getTime();
    expect(ts).toBe(expected);
  });

  it('usa orario predefinito di fascia se time non è impostato e restituisce null se disabilitato', () => {
    const noTimeEvt: AgendaEvent = {
      id: 'n2',
      dateISO: '2026-11-28',
      slot: 'mattina',
      title: 'Corsa',
      notifyEnabled: true,
      notifyMinutesBefore: 15,
    };

    expect(computeNotificationTimestamp(noTimeEvt)).toBe(
      new Date(2026, 10, 28, 8, 45, 0, 0).getTime()
    );
    expect(computeNotificationTimestamp({ ...noTimeEvt, notifyEnabled: false })).toBeNull();
    expect(formatNotificationLeadLabel(15)).toBe('Tra 15 min');
    expect(formatNotificationLeadLabel(60)).toBe('Tra 1 ora');
    expect(formatNotificationLeadLabel(1440)).toBe('Domani');
  });
});
