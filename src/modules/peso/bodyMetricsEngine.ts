import { BodyMetricEntry, BodyMetricGoal, WeightRangeFilter } from './types';

const DAY_MS = 86_400_000;

/**
 * Converte 'YYYY-MM-DD' in millisecondi UTC a mezzanotte per confronti sicuri senza drift di fuso/ora legale.
 */
export function parseISODateUTC(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return Date.UTC(y, m - 1, d);
}

function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Ordina le rilevazioni in ordine cronologico crescente (per grafici).
 */
export function sortBodyEntriesAsc(entries: BodyMetricEntry[]): BodyMetricEntry[] {
  return [...entries].sort((a, b) => {
    const cmp = a.dateISO.localeCompare(b.dateISO);
    return cmp !== 0 ? cmp : a.updatedAt - b.updatedAt;
  });
}

/**
 * Ordina le rilevazioni in ordine cronologico decrescente (per elenco storico).
 */
export function sortBodyEntriesDesc(entries: BodyMetricEntry[]): BodyMetricEntry[] {
  return [...entries].sort((a, b) => {
    const cmp = b.dateISO.localeCompare(a.dateISO);
    return cmp !== 0 ? cmp : b.updatedAt - a.updatedAt;
  });
}

/**
 * Filtra le rilevazioni in base all'intervallo selezionato, restituendole ordinate crescenti.
 */
export function filterBodyEntriesByRange(
  entries: BodyMetricEntry[],
  range: WeightRangeFilter,
  referenceDateISO?: string
): BodyMetricEntry[] {
  const sorted = sortBodyEntriesAsc(entries);
  if (range === 'ALL' || sorted.length === 0) {
    return sorted;
  }

  const refISO = referenceDateISO || sorted[sorted.length - 1].dateISO;
  const refMs = parseISODateUTC(refISO);
  if (Number.isNaN(refMs)) return sorted;

  const days = range === '1M' ? 30 : range === '3M' ? 90 : 180;
  const minMs = refMs - days * DAY_MS;

  return sorted.filter((entry) => {
    const ms = parseISODateUTC(entry.dateISO);
    return !Number.isNaN(ms) && ms >= minMs;
  });
}

export interface MovingAveragePoint {
  entry: BodyMetricEntry;
  movingAvgKg: number;
}

/**
 * Calcola la media mobile per finestra di giorni calendario (default 7 giorni: [data - 6gg .. data]).
 */
export function computeRollingMovingAverage(
  entries: BodyMetricEntry[],
  windowDays = 7
): MovingAveragePoint[] {
  const sorted = sortBodyEntriesAsc(entries);
  const windowMs = Math.max(0, windowDays - 1) * DAY_MS;

  return sorted.map((entry, idx) => {
    const currentMs = parseISODateUTC(entry.dateISO);
    if (Number.isNaN(currentMs)) {
      return { entry, movingAvgKg: entry.weightKg };
    }

    const startMs = currentMs - windowMs;
    let sum = 0;
    let count = 0;

    for (let j = idx; j >= 0; j--) {
      const candidateMs = parseISODateUTC(sorted[j].dateISO);
      if (Number.isNaN(candidateMs)) continue;
      if (candidateMs < startMs) break;
      sum += sorted[j].weightKg;
      count += 1;
    }

    return {
      entry,
      movingAvgKg: count > 0 ? roundTo(sum / count, 2) : entry.weightKg,
    };
  });
}

export interface WeightDeltaInfo {
  deltaKg: number;
  referenceDateISO: string;
  referenceWeightKg: number;
}

export interface WeightSummary {
  latest: BodyMetricEntry | null;
  latestMovingAvgKg: number | null;
  deltaFromPreviousKg: number | null;
  delta7d: WeightDeltaInfo | null;
  delta30d: WeightDeltaInfo | null;
  toGoalKg: number | null;
}

function findReferenceDelta(
  sortedAsc: BodyMetricEntry[],
  latest: BodyMetricEntry,
  daysAgo: number,
  toleranceDays: number
): WeightDeltaInfo | null {
  const latestMs = parseISODateUTC(latest.dateISO);
  if (Number.isNaN(latestMs)) return null;

  const targetMs = latestMs - daysAgo * DAY_MS;
  const maxDiffMs = toleranceDays * DAY_MS;

  let bestEntry: BodyMetricEntry | null = null;
  let bestDiff = Infinity;

  for (const candidate of sortedAsc) {
    if (candidate.dateISO >= latest.dateISO) continue;
    const candidateMs = parseISODateUTC(candidate.dateISO);
    if (Number.isNaN(candidateMs)) continue;

    const diff = Math.abs(candidateMs - targetMs);
    if (diff <= maxDiffMs && diff < bestDiff) {
      bestDiff = diff;
      bestEntry = candidate;
    }
  }

  if (!bestEntry) return null;

  return {
    deltaKg: roundTo(latest.weightKg - bestEntry.weightKg, 1),
    referenceDateISO: bestEntry.dateISO,
    referenceWeightKg: bestEntry.weightKg,
  };
}

/**
 * Calcola tutti i KPI principali (ultimo peso, media mobile 7g, confronto 7g/30g e distanza dal target).
 */
export function computeWeightSummary(
  entries: BodyMetricEntry[],
  goal?: BodyMetricGoal | null
): WeightSummary {
  const sortedAsc = sortBodyEntriesAsc(entries);
  if (sortedAsc.length === 0) {
    return {
      latest: null,
      latestMovingAvgKg: null,
      deltaFromPreviousKg: null,
      delta7d: null,
      delta30d: null,
      toGoalKg: null,
    };
  }

  const maPoints = computeRollingMovingAverage(sortedAsc, 7);
  const latest = sortedAsc[sortedAsc.length - 1];
  const latestMA = maPoints[maPoints.length - 1]?.movingAvgKg ?? latest.weightKg;
  const prev = sortedAsc.length >= 2 ? sortedAsc[sortedAsc.length - 2] : null;

  const targetWeight = goal?.targetWeightKg;
  const toGoalKg =
    targetWeight !== undefined && Number.isFinite(targetWeight)
      ? roundTo(latest.weightKg - targetWeight, 1)
      : null;

  return {
    latest,
    latestMovingAvgKg: roundTo(latestMA, 1),
    deltaFromPreviousKg: prev ? roundTo(latest.weightKg - prev.weightKg, 1) : null,
    delta7d: findReferenceDelta(sortedAsc, latest, 7, 3),
    delta30d: findReferenceDelta(sortedAsc, latest, 30, 7),
    toGoalKg,
  };
}

export function formatWeightKg(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export function formatDeltaKg(delta: number): string {
  const formatted = Math.abs(delta).toFixed(1).replace('.', ',');
  if (delta > 0) return `+${formatted} kg`;
  if (delta < 0) return `-${formatted} kg`;
  return '0,0 kg';
}
