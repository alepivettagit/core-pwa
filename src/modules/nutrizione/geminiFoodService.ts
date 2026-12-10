import { prepareImageForAi } from '../../core/lib/imageUtils';
import { getGeminiClient, getGeminiModelName, mapGeminiError } from '../../core/lib/geminiClient';
import { FoodAnalysisResult, FoodConfidence } from './types';

export const MAX_FOOD_IMAGES = 3;

const FOOD_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    brand: { type: ['string', 'null'] },
    serving_description: { type: 'string' },
    kcal: { type: 'number' },
    kcal_per_100g: { type: ['number', 'null'] },
    health_score: { type: 'integer' },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    macros: {
      type: 'object',
      properties: {
        protein_g: { type: ['number', 'null'] },
        carbs_g: { type: ['number', 'null'] },
        fat_g: { type: ['number', 'null'] },
        sugar_g: { type: ['number', 'null'] },
        fiber_g: { type: ['number', 'null'] },
      },
      required: ['protein_g', 'carbs_g', 'fat_g', 'sugar_g', 'fiber_g'],
    },
    verdict: { type: 'string' },
    pros: { type: 'array', items: { type: 'string' } },
    cons: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'name',
    'serving_description',
    'kcal',
    'health_score',
    'confidence',
    'macros',
    'verdict',
    'pros',
    'cons',
  ],
};

function sanitizeNonNegativeNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw * 10) / 10;
  }
  if (typeof raw === 'string') {
    const parsed = Number(raw.replace(',', '.').replace(/[^\d.-]/g, ''));
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 10) / 10;
    }
  }
  return null;
}

function clampHealthScore(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 5;
  return Math.min(10, Math.max(1, Math.round(num)));
}

function normalizeConfidence(raw: unknown): FoodConfidence {
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'high' || normalized === 'medium' || normalized === 'low') {
      return normalized;
    }
  }
  return 'medium';
}

function sanitizeStringArray(raw: unknown, maxItems = 3): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 120))
    .slice(0, maxItems);
}

/**
 * Valida il numero di immagini selezionate per l'analisi alimentare (min 1, max 3).
 */
export function validateFoodImagesCount(count: number): void {
  if (count < 1) {
    throw new Error('Aggiungi almeno 1 foto del cibo da analizzare.');
  }
  if (count > MAX_FOOD_IMAGES) {
    throw new Error(`Puoi allegare al massimo ${MAX_FOOD_IMAGES} foto dello stesso cibo.`);
  }
}

/**
 * Converte il JSON grezzo restituito da Gemini in un `FoodAnalysisResult` sicuro e validato.
 */
export function parseFoodAiResponse(rawText: string): FoodAnalysisResult {
  const cleaned = rawText.replace(/```json|```/gi, '').trim() || '{}';
  let parsed: Record<string, unknown>;

  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('Risposta IA non leggibile in formato JSON.');
  }

  const name =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim().slice(0, 120)
      : 'Alimento rilevato';

  const brand =
    typeof parsed.brand === 'string' && parsed.brand.trim()
      ? parsed.brand.trim().slice(0, 80)
      : undefined;

  const servingDescription =
    typeof parsed.serving_description === 'string' && parsed.serving_description.trim()
      ? parsed.serving_description.trim().slice(0, 100)
      : '1 porzione stimata';

  const kcalRaw = sanitizeNonNegativeNumber(parsed.kcal);
  const kcal = kcalRaw !== null ? Math.round(kcalRaw) : 0;

  const kcalPer100gRaw = sanitizeNonNegativeNumber(parsed.kcal_per_100g);
  const kcalPer100g = kcalPer100gRaw !== null ? Math.round(kcalPer100gRaw) : undefined;

  const rawMacros =
    parsed.macros && typeof parsed.macros === 'object'
      ? (parsed.macros as Record<string, unknown>)
      : {};

  const verdict =
    typeof parsed.verdict === 'string' && parsed.verdict.trim()
      ? parsed.verdict.trim().slice(0, 260)
      : 'Valutazione nutrizionale stimata dalle immagini fornite.';

  return {
    name,
    ...(brand ? { brand } : {}),
    servingDescription,
    kcal,
    ...(kcalPer100g !== undefined ? { kcalPer100g } : {}),
    healthScore: clampHealthScore(parsed.health_score),
    confidence: normalizeConfidence(parsed.confidence),
    macros: {
      proteinG: sanitizeNonNegativeNumber(rawMacros.protein_g),
      carbsG: sanitizeNonNegativeNumber(rawMacros.carbs_g),
      fatG: sanitizeNonNegativeNumber(rawMacros.fat_g),
      sugarG: sanitizeNonNegativeNumber(rawMacros.sugar_g),
      fiberG: sanitizeNonNegativeNumber(rawMacros.fiber_g),
    },
    verdict,
    pros: sanitizeStringArray(parsed.pros, 3),
    cons: sanitizeStringArray(parsed.cons, 3),
  };
}

/**
 * Analizza da 1 a 3 foto dello stesso alimento tramite Gemini 3.5 Flash-Lite,
 * incrociando etichette, tabella nutrizionale, ingredienti e porzione visiva.
 */
export async function analyzeFoodImages(files: Blob[]): Promise<FoodAnalysisResult> {
  validateFoodImagesCount(files.length);

  const ai = await getGeminiClient();
  const model = getGeminiModelName();

  const preparedImages = await Promise.all(
    files.map((file) => prepareImageForAi(file, 1024, 0.8))
  );

  const prompt = [
    `Analizza questo alimento/pasto. Tutte le ${preparedImages.length} immagini allegate mostrano LO STESSO prodotto o piatto da angolazioni o lati diversi (es. fronte confezione, tabella nutrizionale, lista ingredienti o piatto da più viste): incrocia tutte le informazioni visibili per massimizzare l'accuratezza.`,
    '- name: nome chiaro in italiano del prodotto o piatto.',
    '- brand: marca se visibile, altrimenti null.',
    '- serving_description: porzione a cui si riferiscono le kcal (es. "1 barretta (55g)", "1 pacchetto (150g)", "1 porzione stimata (~250g)").',
    '- kcal: calorie totali stimate per la porzione (numero intero). Se è visibile la tabella nutrizionale, usala con precisione.',
    '- kcal_per_100g: calorie per 100g se leggibili o deducibili, altrimenti null.',
    '- health_score: voto intero da 1 a 10 su quanto fa bene (1 = ultra-processato/eccesso di zuccheri, grassi saturi, sale o calorie vuote; 10 = alimento naturale, nutriente e bilanciato).',
    '- confidence: "high" se hai tabella nutrizionale o prodotto chiaramente identificabile, "medium" se identificazione buona ma porzione stimata, "low" se foto poco chiara o piatto complesso.',
    '- macros: stima in grammi per la porzione (protein_g, carbs_g, fat_g, sugar_g, fiber_g), null se non determinabile.',
    '- verdict: sintesi oggettiva in italiano (max 2 frasi) sul profilo nutrizionale.',
    '- pros: massimo 3 punti di forza brevi in italiano.',
    '- cons: massimo 3 criticità brevi in italiano.',
  ].join('\n');

  try {
    const response = await ai.interactions.create({
      model,
      store: false,
      input: [
        { type: 'text', text: prompt },
        ...preparedImages.map((img) => ({
          type: 'image' as const,
          data: img.base64,
          mime_type: img.mimeType,
        })),
      ],
      generation_config: {
        thinking_level: 'minimal',
        temperature: 0.1,
        max_output_tokens: 650,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: FOOD_RESPONSE_SCHEMA,
      },
    });

    const rawText = response.output_text;
    if (!rawText) {
      throw new Error('Nessuna risposta ricevuta da Gemini per queste immagini.');
    }

    return parseFoodAiResponse(rawText);
  } catch (err) {
    throw mapGeminiError(err);
  }
}
