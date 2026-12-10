import { describe, it, expect } from 'vitest';
import {
  computeRollingMovingAverage,
  computeWeightSummary,
  filterBodyEntriesByRange,
  formatDeltaKg,
  formatWeightKg,
  sortBodyEntriesAsc,
  sortBodyEntriesDesc
} from '../../src/modules/peso/bodyMetricsEngine';
import { BodyMetricEntry } from '../../src/modules/peso/types';

function makeEntry(dateISO: string, weightKg: number): BodyMetricEntry {
  return {
    id: dateISO,
    dateISO,
    weightKg,
    updatedAt: 1000,
  };
}

describe('bodyMetricsEngine', () => {
  it('ordina le rilevazioni in ordine crescente e decrescente', () => {
    const entries = [
      makeEntry('2026-11-20', 80.2),
      makeEntry('2026-11-10', 81.5),
      makeEntry('2026-11-27', 79.4),
    ];

    expect(sortBodyEntriesAsc(entries).map((e) => e.dateISO)).toEqual([
      '2026-11-10',
      '2026-11-20',
      '2026-11-27',
    ]);
    expect(sortBodyEntriesDesc(entries).map((e) => e.dateISO)).toEqual([
      '2026-11-27',
      '2026-11-20',
      '2026-11-10',
    ]);
  });

  it('filtra correttamente per intervallo temporale', () => {
    const entries = [
      makeEntry('2026-04-01', 84.0),
      makeEntry('2026-07-15', 82.0),
      makeEntry('2026-10-10', 80.5),
      makeEntry('2026-11-10', 79.8),
      makeEntry('2026-11-27', 79.0),
    ];

    expect(filterBodyEntriesByRange(entries, '1M', '2026-11-27').map((e) => e.dateISO)).toEqual([
      '2026-11-10',
      '2026-11-27',
    ]);
    expect(filterBodyEntriesByRange(entries, '3M', '2026-11-27').map((e) => e.dateISO)).toEqual([
      '2026-10-10',
      '2026-11-10',
      '2026-11-27',
    ]);
    expect(filterBodyEntriesByRange(entries, 'ALL', '2026-11-27')).toHaveLength(5);
  });

  it('calcola la media mobile sui 7 giorni calendario', () => {
    const entries = [
      makeEntry('2026-11-10', 82.0), // fuori finestra di 7gg rispetto al 20
      makeEntry('2026-11-14', 80.0), // [14..20] = 7 giorni -> inclusa per il 20
      makeEntry('2026-11-17', 79.0),
      makeEntry('2026-11-20', 78.0),
    ];

    const ma = computeRollingMovingAverage(entries, 7);
    expect(ma[0].movingAvgKg).toBe(82.0);
    expect(ma[1].movingAvgKg).toBe(81.0); // media di 82 (10 nov) e 80 (14 nov)
    expect(ma[2].movingAvgKg).toBe(79.5); // media di 80 (14 nov) e 79 (17 nov)
    expect(ma[3].movingAvgKg).toBe(79.0); // media di 80, 79, 78
  });

  it('calcola KPI completi con confronti a 7g, 30g e distanza dal target', () => {
    const entries = [
      makeEntry('2026-10-27', 81.2), // 31 giorni fa (dentro tolleranza ±7g rispetto al 27/11)
      makeEntry('2026-11-20', 79.8), // 7 giorni fa esatti
      makeEntry('2026-11-26', 79.3), // ieri
      makeEntry('2026-11-27', 79.0), // oggi
    ];

    const summary = computeWeightSummary(entries, { targetWeightKg: 75.0 });
    expect(summary.latest?.weightKg).toBe(79.0);
    expect(summary.deltaFromPreviousKg).toBe(-0.3);
    expect(summary.delta7d).toEqual({
      deltaKg: -0.8,
      referenceDateISO: '2026-11-20',
      referenceWeightKg: 79.8,
    });
    expect(summary.delta30d).toEqual({
      deltaKg: -2.2,
      referenceDateISO: '2026-10-27',
      referenceWeightKg: 81.2,
    });
    expect(summary.toGoalKg).toBe(4.0);
  });

  it('formatta correttamente pesi e variazioni in italiano', () => {
    expect(formatWeightKg(79)).toBe('79,0');
    expect(formatWeightKg(79.4)).toBe('79,4');
    expect(formatDeltaKg(-1.2)).toBe('-1,2 kg');
    expect(formatDeltaKg(0.5)).toBe('+0,5 kg');
    expect(formatDeltaKg(0)).toBe('0,0 kg');
  });
});
