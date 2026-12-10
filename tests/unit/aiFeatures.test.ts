import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AI_FEATURES,
  DEFAULT_BENESSERE_FEATURES,
  resolveAiFeatures,
  resolveBenessereFeatures,
} from '../../src/core/types';

describe('resolveAiFeatures', () => {
  it('restituisce tutte le funzionalità IA attive se il profilo non ha preferenze salvate', () => {
    expect(resolveAiFeatures(undefined)).toEqual(DEFAULT_AI_FEATURES);
    expect(resolveAiFeatures({})).toEqual({
      coreAssistant: true,
      foodScanner: true,
      receiptScanner: true,
    });
  });

  it('rispetta i singoli flag disattivati mantenendo il default true sugli altri', () => {
    expect(resolveAiFeatures({ coreAssistant: false })).toEqual({
      coreAssistant: false,
      foodScanner: true,
      receiptScanner: true,
    });

    expect(
      resolveAiFeatures({
        coreAssistant: false,
        foodScanner: false,
        receiptScanner: true,
      })
    ).toEqual({
      coreAssistant: false,
      foodScanner: false,
      receiptScanner: true,
    });
  });
});

describe('resolveBenessereFeatures', () => {
  it('restituisce Palestra e Peso attivi di default se il profilo non ha preferenze salvate', () => {
    expect(resolveBenessereFeatures(undefined)).toEqual(DEFAULT_BENESSERE_FEATURES);
    expect(resolveBenessereFeatures({})).toEqual({
      workouts: true,
      weight: true,
    });
  });

  it('rispetta la disattivazione selettiva di Palestra o Peso', () => {
    expect(resolveBenessereFeatures({ workouts: false })).toEqual({
      workouts: false,
      weight: true,
    });
    expect(resolveBenessereFeatures({ weight: false })).toEqual({
      workouts: true,
      weight: false,
    });
  });
});
