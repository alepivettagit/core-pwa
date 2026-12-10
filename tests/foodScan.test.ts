import { describe, expect, it } from 'vitest';
import {
  MAX_FOOD_IMAGES,
  parseFoodAiResponse,
  validateFoodImagesCount,
} from '../src/modules/nutrizione/geminiFoodService';

describe('validateFoodImagesCount', () => {
  it('consente da 1 a 3 immagini', () => {
    expect(() => validateFoodImagesCount(1)).not.toThrow();
    expect(() => validateFoodImagesCount(2)).not.toThrow();
    expect(() => validateFoodImagesCount(MAX_FOOD_IMAGES)).not.toThrow();
  });

  it('rifiuta 0 immagini o più di 3 immagini', () => {
    expect(() => validateFoodImagesCount(0)).toThrow();
    expect(() => validateFoodImagesCount(4)).toThrow();
  });
});

describe('parseFoodAiResponse', () => {
  it('parsa correttamente una risposta JSON completa con fence markdown', () => {
    const raw = [
      '```json',
      JSON.stringify({
        name: 'Barretta Proteica Cioccolato',
        brand: 'Enervit',
        serving_description: '1 barretta (55g)',
        kcal: 210,
        kcal_per_100g: 382,
        health_score: 7,
        confidence: 'high',
        macros: {
          protein_g: 20.5,
          carbs_g: 16,
          fat_g: 6.2,
          sugar_g: 2.1,
          fiber_g: 4.5,
        },
        verdict: 'Buono snack proteico con zuccheri contenuti.',
        pros: ['Alto contenuto proteico', 'Pochi zuccheri', 'Buone fibre', 'Extra ignorato'],
        cons: ['Prodotto lavorato'],
      }),
      '```',
    ].join('\n');

    const parsed = parseFoodAiResponse(raw);

    expect(parsed.name).toBe('Barretta Proteica Cioccolato');
    expect(parsed.brand).toBe('Enervit');
    expect(parsed.kcal).toBe(210);
    expect(parsed.kcalPer100g).toBe(382);
    expect(parsed.healthScore).toBe(7);
    expect(parsed.confidence).toBe('high');
    expect(parsed.macros).toEqual({
      proteinG: 20.5,
      carbsG: 16,
      fatG: 6.2,
      sugarG: 2.1,
      fiberG: 4.5,
    });
    expect(parsed.pros).toHaveLength(3);
    expect(parsed.cons).toEqual(['Prodotto lavorato']);
  });

  it('limita healthScore tra 1 e 10 e gestisce valori mancanti', () => {
    const lowRaw = JSON.stringify({
      name: 'Patatine fritte',
      kcal: 540,
      health_score: -2,
      confidence: 'invalid',
      macros: {},
    });
    const highRaw = JSON.stringify({
      name: 'Insalata mista',
      kcal: '120',
      health_score: 14.7,
      confidence: 'low',
    });

    const low = parseFoodAiResponse(lowRaw);
    const high = parseFoodAiResponse(highRaw);

    expect(low.healthScore).toBe(1);
    expect(low.confidence).toBe('medium');
    expect(low.macros.proteinG).toBeNull();

    expect(high.healthScore).toBe(10);
    expect(high.kcal).toBe(120);
    expect(high.confidence).toBe('low');
  });

  it('solleva errore su JSON non valido', () => {
    expect(() => parseFoodAiResponse('non è json')).toThrow();
  });
});
