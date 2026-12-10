import { CategoryConfig, PRESET_CATEGORIES, TransactionType } from './types';
import { prepareImageForAi } from './imageUtils';
import { getGeminiClient, getGeminiModelName, mapGeminiError } from '../../core/lib/geminiClient';

export interface ReceiptScanResult {
  type: TransactionType;
  amountCents?: number;
  title?: string;
  date?: string;
  category: string;
  note?: string;
}

const RECEIPT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['expense', 'income'] },
    total: { type: ['number', 'null'] },
    merchant: { type: ['string', 'null'] },
    date: { type: ['string', 'null'] },
    category: { type: 'string' },
    items_summary: { type: ['string', 'null'] },
  },
  required: ['type', 'category'],
};

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

function normalizeReceiptDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, ys, ms, ds] = isoMatch;
    return isValidCalendarDate(Number(ys), Number(ms), Number(ds)) ? trimmed : undefined;
  }

  const itMatch = trimmed.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (itMatch) {
    const [, ds, ms, ys] = itMatch;
    const d = Number(ds);
    const m = Number(ms);
    const y = ys.length === 2 ? 2000 + Number(ys) : Number(ys);
    if (isValidCalendarDate(y, m, d)) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return undefined;
}

function resolveCategoryForType(
  rawCategory: unknown,
  type: TransactionType,
  categories: CategoryConfig[]
): string {
  const pool = (categories.length > 0 ? categories : PRESET_CATEGORIES).filter((c) =>
    type === 'income' ? c.type === 'income' : c.type === 'expense'
  );
  const fallback = pool[0]?.name || (type === 'income' ? 'Stipendio' : 'Altro');

  if (typeof rawCategory !== 'string' || !rawCategory.trim()) {
    return fallback;
  }

  const normalized = rawCategory.trim().toLowerCase();
  const exact = pool.find((c) => c.name.trim().toLowerCase() === normalized);
  if (exact) return exact.name;

  const partial = pool.find(
    (c) =>
      c.name.toLowerCase().includes(normalized) ||
      normalized.includes(c.name.toLowerCase())
  );
  return partial ? partial.name : fallback;
}

/**
 * Converte il JSON grezzo restituito da Gemini in un `ReceiptScanResult` validato e sicuro.
 */
export function parseReceiptAiResponse(
  rawText: string,
  categories: CategoryConfig[] = PRESET_CATEGORIES
): ReceiptScanResult {
  const cleaned = rawText.replace(/```json|```/gi, '').trim() || '{}';
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('Risposta IA non leggibile in formato JSON.');
  }

  const type: TransactionType =
    typeof parsed.type === 'string' && parsed.type.trim().toLowerCase() === 'income'
      ? 'income'
      : 'expense';

  let amountCents: number | undefined;
  const rawTotal = parsed.total;
  if (typeof rawTotal === 'number' && Number.isFinite(rawTotal) && rawTotal > 0) {
    amountCents = Math.round(rawTotal * 100);
  } else if (typeof rawTotal === 'string') {
    const normalizedNum = Number(
      rawTotal.replace(/[€\s]/g, '').replace(',', '.')
    );
    if (Number.isFinite(normalizedNum) && normalizedNum > 0) {
      amountCents = Math.round(normalizedNum * 100);
    }
  }

  const title =
    typeof parsed.merchant === 'string' && parsed.merchant.trim()
      ? parsed.merchant.trim().slice(0, 120)
      : undefined;

  const date = normalizeReceiptDate(parsed.date);

  const category = resolveCategoryForType(parsed.category, type, categories);

  const note =
    typeof parsed.items_summary === 'string' && parsed.items_summary.trim()
      ? parsed.items_summary.trim().slice(0, 200)
      : undefined;

  return {
    type,
    ...(amountCents ? { amountCents } : {}),
    ...(title ? { title } : {}),
    ...(date ? { date } : {}),
    category,
    ...(note ? { note } : {}),
  };
}

/**
 * Analizza uno scontrino fiscale o uno screenshot di pagamento digitale tramite Gemini 3.5 Flash-Lite
 * ottimizzato per latenza minima (`thinking_level: 'minimal'`, compressione 1024px/80%).
 */
export async function analyzeReceiptImage(params: {
  file: Blob;
  categories?: CategoryConfig[];
}): Promise<ReceiptScanResult> {
  const ai = await getGeminiClient();
  const model = getGeminiModelName();

  const categories = params.categories?.length ? params.categories : PRESET_CATEGORIES;
  const expenseCats = categories.filter((c) => c.type === 'expense').map((c) => c.name);
  const incomeCats = categories.filter((c) => c.type === 'income').map((c) => c.name);

  const { base64, mimeType } = await prepareImageForAi(params.file, 1024, 0.8);

  const prompt = [
    'Estrai i dati contabili da questo scontrino o screenshot di pagamento (Satispay, PayPal, Apple Pay, Revolut, banca, POS).',
    '- type: "income" SOLO se è chiaramente un accredito/rimborso/pagamento ricevuto (es. "Hai ricevuto", "+€", "Accredito"), altrimenti "expense".',
    '- total: importo totale finale numerico (es. 24.50) o null se illeggibile.',
    '- merchant: nome negozio/esercente o persona/servizio controparte o null.',
    '- date: data in formato YYYY-MM-DD (convertendo eventuali date GG/MM/AA o GG/MM/AAAA) oppure null se illeggibile.',
    `- category: scegli ESATTAMENTE una voce da [${expenseCats.join(', ')}] se expense, oppure [${incomeCats.join(', ')}] se income.`,
    '- items_summary: brevissimo riassunto in italiano di prodotti o metodo pagamento (max 10 parole) o null.',
  ].join('\n');

  try {
    const response = await ai.interactions.create({
      model,
      store: false,
      input: [
        { type: 'text', text: prompt },
        { type: 'image', data: base64, mime_type: mimeType },
      ],
      generation_config: {
        thinking_level: 'minimal',
        temperature: 0.1,
        max_output_tokens: 350,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: RECEIPT_RESPONSE_SCHEMA,
      },
    });

    const rawText = response.output_text;
    if (!rawText) {
      throw new Error('Nessuna risposta ricevuta da Gemini per questa immagine.');
    }

    return parseReceiptAiResponse(rawText, categories);
  } catch (err) {
    throw mapGeminiError(err);
  }
}
