/**
 * Tipi TypeScript per il modulo Peso Corporeo & Progressi Fisici.
 */

export interface BodyMeasurements {
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  bodyFatPct?: number;
}

export interface BodyMetricEntry {
  id: string; // Uguale a dateISO ('YYYY-MM-DD') per avere 1 rilevazione canonica al giorno
  dateISO: string;
  weightKg: number;
  measurements?: BodyMeasurements;
  note?: string;
  updatedAt: number;
}

export interface BodyMetricGoal {
  targetWeightKg?: number;
  updatedAt?: number;
}

export type WeightRangeFilter = '1M' | '3M' | '6M' | 'ALL';
