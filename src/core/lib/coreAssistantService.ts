import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { AgendaEvent, AgendaSlot } from '../../modules/impegni/types';
import {
  saveAgendaEvent,
  deleteAgendaEvent,
  fetchEventsByDateRange
} from '../../modules/impegni/impegniService';
import { ListItem, SharedList } from '../../modules/liste/types';
import {
  addListItem,
  fetchListItems,
  softDeleteItem,
  toggleItemChecked
} from '../../modules/liste/listeService';
import {
  Account,
  CategoryConfig,
  PRESET_CATEGORIES,
  Transaction,
  TransactionType
} from '../../modules/portafoglio/types';
import { saveTransaction, deleteTransaction } from '../../modules/portafoglio/portafoglioService';
import { saveBodyEntry, deleteBodyEntry } from '../../modules/peso/pesoService';
import { formatWeightKg } from '../../modules/peso/bodyMetricsEngine';
import { dataCache } from './dataCache';
import { getGeminiClient, getGeminiModelName, mapGeminiError } from './geminiClient';

export type CoreAction =
  | {
      kind: 'transaction';
      txType: TransactionType;
      amountCents: number;
      title: string;
      category: string;
      accountId: string;
      accountName: string;
      dateISO: string;
      note?: string;
    }
  | {
      kind: 'agenda';
      title: string;
      dateISO: string;
      slot: AgendaSlot;
      time?: string;
    }
  | {
      kind: 'list_items';
      listCode: string;
      listName: string;
      items: string[];
    }
  | {
      kind: 'body_metric';
      weightKg: number;
      dateISO: string;
      note?: string;
    }
  | {
      kind: 'complete_list_items';
      listCode: string;
      listName: string;
      explicitListSpecified: boolean;
      items: string[];
    }
  | {
      kind: 'delete_transaction';
      title?: string;
      txType?: 'expense' | 'income';
      amountCents?: number;
      dateISO?: string;
      isLatest?: boolean;
    }
  | {
      kind: 'delete_agenda';
      title?: string;
      dateISO?: string;
      slot?: AgendaSlot;
      time?: string;
      isLatest?: boolean;
    };

export interface CoreExecutionResultItem {
  kind: CoreAction['kind'];
  moduleLabel: string;
  headline: string;
  detail: string;
}

export type UndoRecord =
  | { kind: 'transaction'; id: string }
  | { kind: 'agenda'; id: string }
  | { kind: 'list_item'; listCode: string; itemId: string }
  | { kind: 'body_metric'; id: string }
  | { kind: 'uncheck_list_item'; listCode: string; itemId: string }
  | { kind: 'restore_transaction'; transaction: Transaction }
  | { kind: 'restore_agenda'; event: AgendaEvent };

export interface CoreExecutionSummary {
  results: CoreExecutionResultItem[];
  undoRecords: UndoRecord[];
}

export interface CoreParseContext {
  todayISO: string;
  accounts: Account[];
  categories: CategoryConfig[];
  lists: SharedList[];
  pinnedList?: SharedList;
}

const CORE_ASSISTANT_SCHEMA = {
  type: 'object',
  properties: {
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: [
              'transaction',
              'agenda',
              'list_items',
              'body_metric',
              'complete_list_items',
              'delete_transaction',
              'delete_agenda',
            ],
          },
          txType: { type: ['string', 'null'], enum: ['expense', 'income', null] },
          amountEur: { type: ['number', 'null'] },
          category: { type: ['string', 'null'] },
          accountName: { type: ['string', 'null'] },
          slot: { type: ['string', 'null'], enum: ['mattina', 'pome', 'sera', null] },
          time: { type: ['string', 'null'] },
          listName: { type: ['string', 'null'] },
          items: {
            type: ['array', 'null'],
            items: { type: 'string' },
          },
          weightKg: { type: ['number', 'null'] },
          title: { type: ['string', 'null'] },
          dateISO: { type: ['string', 'null'] },
          note: { type: ['string', 'null'] },
          isLatest: { type: ['boolean', 'null'] },
        },
        required: ['kind'],
      },
    },
  },
  required: ['actions'],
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

function parseOptionalDateISO(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const [, ys, ms, ds] = match;
  return isValidCalendarDate(Number(ys), Number(ms), Number(ds)) ? trimmed : undefined;
}

function normalizeDateISO(raw: unknown, fallbackISO: string): string {
  return parseOptionalDateISO(raw) || fallbackISO;
}

function normalizeTimeHHmm(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const match = raw.trim().match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
  if (!match) return undefined;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function resolveSlot(rawSlot: unknown, normalizedTime?: string): AgendaSlot {
  if (rawSlot === 'mattina' || rawSlot === 'pome' || rawSlot === 'sera') {
    return rawSlot;
  }
  if (normalizedTime) {
    const hour = Number(normalizedTime.split(':')[0]);
    if (hour < 13) return 'mattina';
    if (hour < 19) return 'pome';
    return 'sera';
  }
  return 'mattina';
}

function resolveCategory(
  rawCategory: unknown,
  type: TransactionType,
  categories: CategoryConfig[]
): string {
  const pool = (categories.length > 0 ? categories : PRESET_CATEGORIES).filter((c) =>
    type === 'income' ? c.type === 'income' : c.type === 'expense'
  );
  const fallback = pool[0]?.name || (type === 'income' ? 'Stipendio' : 'Altro');
  if (typeof rawCategory !== 'string' || !rawCategory.trim()) return fallback;

  const q = rawCategory.trim().toLowerCase();
  const exact = pool.find((c) => c.name.trim().toLowerCase() === q);
  if (exact) return exact.name;

  const partial = pool.find(
    (c) => c.name.toLowerCase().includes(q) || q.includes(c.name.toLowerCase())
  );
  return partial ? partial.name : fallback;
}

function resolveAccount(rawAccountName: unknown, accounts: Account[]): Account | undefined {
  const active = accounts.filter((a) => !a.archived);
  if (active.length === 0) return undefined;
  if (typeof rawAccountName !== 'string' || !rawAccountName.trim()) {
    return active[0];
  }

  const q = rawAccountName.trim().toLowerCase();
  const exact = active.find((a) => a.name.trim().toLowerCase() === q);
  if (exact) return exact;

  const partial = active.find(
    (a) => a.name.toLowerCase().includes(q) || q.includes(a.name.toLowerCase())
  );
  if (partial) return partial;

  if (/carta|bancomat|debito|credito|revolut|paypal|banca/.test(q)) {
    const bankLike = active.find(
      (a) =>
        a.type === 'carta' ||
        a.type === 'corrente' ||
        /carta|banca|conto|revolut|intesa|fineco|postepay/i.test(a.name)
    );
    if (bankLike) return bankLike;
  }

  if (/contant|cash|portafoglio/.test(q)) {
    const cashLike = active.find(
      (a) => a.type === 'contanti' || /contant|cash/i.test(a.name)
    );
    if (cashLike) return cashLike;
  }

  return active[0];
}

function resolveList(
  rawListName: unknown,
  lists: SharedList[],
  pinnedList?: SharedList
): SharedList | undefined {
  if (lists.length === 0) return undefined;
  if (typeof rawListName !== 'string' || !rawListName.trim()) {
    return pinnedList || lists[0];
  }

  const q = rawListName.trim().toLowerCase();
  const exact = lists.find((l) => l.name.trim().toLowerCase() === q);
  if (exact) return exact;

  const partial = lists.find(
    (l) => l.name.toLowerCase().includes(q) || q.includes(l.name.toLowerCase())
  );
  return partial || pinnedList || lists[0];
}

function parseNumberValue(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const cleaned = Number(raw.replace(/[€kg\s]/gi, '').replace(',', '.'));
    if (Number.isFinite(cleaned)) return cleaned;
  }
  return undefined;
}

export function normalizeMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Trova una voce attiva e non ancora spuntata corrispondente alla query testuale.
 */
export function findMatchingListItem(
  items: ListItem[],
  queryText: string
): ListItem | undefined {
  const q = normalizeMatchText(queryText);
  if (!q) return undefined;

  const candidates = items.filter((item) => !item.deleted && !item.checked);
  if (candidates.length === 0) return undefined;

  const exact = candidates.find((item) => normalizeMatchText(item.text) === q);
  if (exact) return exact;

  const startsWith = candidates.find((item) => normalizeMatchText(item.text).startsWith(q));
  if (startsWith) return startsWith;

  const contains = candidates.filter((item) => {
    const norm = normalizeMatchText(item.text);
    return norm.includes(q) || q.includes(norm);
  });

  if (contains.length === 0) return undefined;
  contains.sort((a, b) => a.text.length - b.text.length);
  return contains[0];
}

/**
 * Trova la transazione corrispondente a criteri di annullamento/eliminazione.
 */
export function findMatchingTransaction(
  transactions: Transaction[],
  criteria: {
    title?: string;
    txType?: 'expense' | 'income';
    amountCents?: number;
    dateISO?: string;
    isLatest?: boolean;
  }
): Transaction | undefined {
  const pool = [...transactions]
    .filter((t) => (criteria.txType ? t.type === criteria.txType : t.type !== 'transfer'))
    .sort((a, b) => {
      const cmpDate = b.date.localeCompare(a.date);
      return cmpDate !== 0 ? cmpDate : b.createdAt - a.createdAt;
    });

  if (pool.length === 0) return undefined;

  const titleNorm = criteria.title ? normalizeMatchText(criteria.title) : '';

  if (criteria.isLatest && !titleNorm && !criteria.amountCents && !criteria.dateISO) {
    return pool[0];
  }

  let best: Transaction | undefined;
  let bestScore = -1;

  for (const tx of pool) {
    if (criteria.dateISO && tx.date !== criteria.dateISO) continue;
    if (criteria.amountCents && tx.amountCents !== criteria.amountCents) continue;

    let score = 1;
    if (titleNorm) {
      const haystack = normalizeMatchText(
        `${tx.title || ''} ${tx.category || ''} ${tx.note || ''}`
      );
      if (!haystack.includes(titleNorm)) {
        continue;
      }
      if (normalizeMatchText(tx.title || '') === titleNorm) {
        score += 40;
      } else {
        score += 20;
      }
    }

    if (criteria.amountCents) score += 30;
    if (criteria.dateISO) score += 15;

    if (score > bestScore) {
      bestScore = score;
      best = tx;
    }
  }

  return best;
}

/**
 * Trova l'impegno corrispondente a criteri di annullamento/eliminazione.
 */
export function findMatchingAgendaEvent(
  events: AgendaEvent[],
  criteria: {
    title?: string;
    dateISO?: string;
    slot?: AgendaSlot;
    time?: string;
    isLatest?: boolean;
  }
): AgendaEvent | undefined {
  const pool = [...events].sort((a, b) => {
    const cmpDate = b.dateISO.localeCompare(a.dateISO);
    return cmpDate !== 0 ? cmpDate : (b.updatedAt || 0) - (a.updatedAt || 0);
  });

  if (pool.length === 0) return undefined;

  const titleNorm = criteria.title ? normalizeMatchText(criteria.title) : '';

  let best: AgendaEvent | undefined;
  let bestScore = -1;

  for (const evt of pool) {
    if (criteria.dateISO && evt.dateISO !== criteria.dateISO) continue;
    if (criteria.slot && evt.slot !== criteria.slot) continue;
    if (criteria.time && evt.time !== criteria.time) continue;

    let score = 1;
    if (titleNorm) {
      const evtTitleNorm = normalizeMatchText(evt.title);
      if (!evtTitleNorm.includes(titleNorm) && !titleNorm.includes(evtTitleNorm)) {
        continue;
      }
      score += evtTitleNorm === titleNorm ? 40 : 20;
    } else if (!criteria.isLatest && !criteria.time && !criteria.slot) {
      // Richiede almeno un filtro specifico se non è esplicitamente "ultimo impegno"
      continue;
    }

    if (criteria.dateISO) score += 15;
    if (criteria.time) score += 20;
    if (criteria.slot) score += 10;

    if (score > bestScore) {
      bestScore = score;
      best = evt;
    }
  }

  return best;
}

/**
 * Converte il JSON restituito da Gemini in azioni tipizzate e validate sul contesto reale dell'utente.
 */
export function parseCoreAssistantResponse(
  rawText: string,
  ctx: CoreParseContext
): CoreAction[] {
  const cleaned = rawText.replace(/```json|```/gi, '').trim() || '{}';
  let parsed: { actions?: unknown[] };

  try {
    parsed = JSON.parse(cleaned) as { actions?: unknown[] };
  } catch {
    throw new Error('Risposta IA non interpretabile. Prova a riformulare la richiesta.');
  }

  if (!Array.isArray(parsed.actions)) {
    return [];
  }

  const resolved: CoreAction[] = [];

  for (const rawItem of parsed.actions) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;

    if (item.kind === 'transaction') {
      const amountEur = parseNumberValue(item.amountEur);
      const account = resolveAccount(item.accountName, ctx.accounts);
      if (!amountEur || amountEur <= 0 || !account) continue;

      const txType: TransactionType = item.txType === 'income' ? 'income' : 'expense';
      const category = resolveCategory(item.category, txType, ctx.categories);
      const title =
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 120)
          : category;
      const dateISO = normalizeDateISO(item.dateISO, ctx.todayISO);
      const note =
        typeof item.note === 'string' && item.note.trim()
          ? item.note.trim().slice(0, 200)
          : undefined;

      resolved.push({
        kind: 'transaction',
        txType,
        amountCents: Math.round(amountEur * 100),
        title,
        category,
        accountId: account.id,
        accountName: account.name,
        dateISO,
        ...(note ? { note } : {}),
      });
    } else if (item.kind === 'agenda') {
      const title =
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 140)
          : '';
      if (!title) continue;

      const dateISO = normalizeDateISO(item.dateISO, ctx.todayISO);
      const time = normalizeTimeHHmm(item.time);
      const slot = resolveSlot(item.slot, time);

      resolved.push({
        kind: 'agenda',
        title,
        dateISO,
        slot,
        ...(time ? { time } : {}),
      });
    } else if (item.kind === 'list_items' || item.kind === 'complete_list_items') {
      const targetList = resolveList(item.listName, ctx.lists, ctx.pinnedList);
      if (!targetList) continue;

      const rawItems = Array.isArray(item.items)
        ? item.items
        : typeof item.title === 'string' && item.title.trim()
        ? [item.title]
        : [];

      const items = rawItems
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().slice(0, 200));

      if (items.length === 0) continue;

      if (item.kind === 'list_items') {
        resolved.push({
          kind: 'list_items',
          listCode: targetList.code,
          listName: targetList.name,
          items,
        });
      } else {
        resolved.push({
          kind: 'complete_list_items',
          listCode: targetList.code,
          listName: targetList.name,
          explicitListSpecified: Boolean(
            typeof item.listName === 'string' && item.listName.trim()
          ),
          items,
        });
      }
    } else if (item.kind === 'body_metric') {
      const weightKg = parseNumberValue(item.weightKg);
      if (!weightKg || weightKg < 20 || weightKg > 350) continue;

      const dateISO = normalizeDateISO(item.dateISO, ctx.todayISO);
      const note =
        typeof item.note === 'string' && item.note.trim()
          ? item.note.trim().slice(0, 120)
          : undefined;

      resolved.push({
        kind: 'body_metric',
        weightKg: Math.round(weightKg * 10) / 10,
        dateISO,
        ...(note ? { note } : {}),
      });
    } else if (item.kind === 'delete_transaction') {
      const amountEur = parseNumberValue(item.amountEur);
      const title =
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 120)
          : undefined;
      const txType =
        item.txType === 'expense' || item.txType === 'income' ? item.txType : undefined;
      const dateISO = parseOptionalDateISO(item.dateISO);
      const isLatest = item.isLatest === true;

      if (!title && !amountEur && !dateISO && !isLatest) continue;

      resolved.push({
        kind: 'delete_transaction',
        ...(title ? { title } : {}),
        ...(txType ? { txType } : {}),
        ...(amountEur && amountEur > 0 ? { amountCents: Math.round(amountEur * 100) } : {}),
        ...(dateISO ? { dateISO } : {}),
        ...(isLatest ? { isLatest } : {}),
      });
    } else if (item.kind === 'delete_agenda') {
      const title =
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 140)
          : undefined;
      const dateISO = parseOptionalDateISO(item.dateISO);
      const time = normalizeTimeHHmm(item.time);
      const slot =
        item.slot === 'mattina' || item.slot === 'pome' || item.slot === 'sera'
          ? item.slot
          : undefined;
      const isLatest = item.isLatest === true;

      if (!title && !time && !slot && !isLatest) continue;

      resolved.push({
        kind: 'delete_agenda',
        ...(title ? { title } : {}),
        ...(dateISO ? { dateISO } : {}),
        ...(slot ? { slot } : {}),
        ...(time ? { time } : {}),
        ...(isLatest ? { isLatest } : {}),
      });
    }
  }

  return resolved;
}

/**
 * Trascrive un audio vocale in testo italiano (usato come fallback sui browser privi di Web Speech API).
 */
export async function transcribeAudioWithGemini(audioBlob: Blob): Promise<string> {
  const ai = await getGeminiClient();
  const arrayBuffer = await audioBlob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const base64Audio = btoa(binary);
  const mimeType = audioBlob.type || 'audio/webm';

  try {
    const response = await ai.interactions.create({
      model: getGeminiModelName(),
      store: false,
      input: [
        {
          type: 'text',
          text: 'Trascrivi esattamente in italiano ciò che viene detto in questo audio. Restituisci SOLO il testo trascritto senza punteggiatura superflua o commenti.',
        },
        {
          type: 'audio',
          data: base64Audio,
          mime_type: mimeType,
        },
      ],
      generation_config: {
        thinking_level: 'minimal',
        temperature: 0.0,
        max_output_tokens: 180,
      },
    });

    return (response.output_text || '').trim();
  } catch (err) {
    throw mapGeminiError(err);
  }
}

/**
 * Interpreta un comando in linguaggio naturale con prompt compatto ottimizzato per Gemini 3.5 Flash-Lite.
 */
export async function interpretPromptWithCore(
  promptText: string,
  ctx: CoreParseContext
): Promise<CoreAction[]> {
  const cleanPrompt = promptText.trim();
  if (!cleanPrompt) {
    throw new Error('Inserisci o detta un comando prima di inviare.');
  }

  const ai = await getGeminiClient();
  const categories = ctx.categories.length > 0 ? ctx.categories : PRESET_CATEGORIES;
  const expenseCats = categories.filter((c) => c.type === 'expense').map((c) => c.name);
  const incomeCats = categories.filter((c) => c.type === 'income').map((c) => c.name);
  const accountNames = ctx.accounts.filter((a) => !a.archived).map((a) => a.name);
  const listNames = ctx.lists.map((l) => l.name);
  const weekdayIT = format(new Date(`${ctx.todayISO}T12:00:00`), 'EEEE', { locale: it });

  const compactSystemPrompt = [
    `Sei l'assistente dell'app Core. Estrai una o più azioni dal comando utente.`,
    `Oggi: ${ctx.todayISO} (${weekdayIT})`,
    `Conti: ${accountNames.join(', ') || 'Nessun conto creato'}`,
    `Cat. uscite: ${expenseCats.join(', ')}`,
    `Cat. entrate: ${incomeCats.join(', ')}`,
    `Liste: ${listNames.join(', ') || 'nessuna'}${ctx.pinnedList ? ` (predefinita: ${ctx.pinnedList.name})` : ''}`,
    `Tipi kind: transaction, agenda, list_items, body_metric, complete_list_items, delete_transaction, delete_agenda.`,
    `- transaction: nuova spesa/entrata (txType, amountEur, title, category esatta, accountName, dateISO, note).`,
    `- agenda: nuovo impegno (title, dateISO risolta da oggi/domani/giorno, slot mattina|pome|sera, time HH:mm).`,
    `- list_items: aggiungi voci (listName, items[]).`,
    `- complete_list_items: spunta come fatte voci in lista ("ho comprato", "spunta", "fatto", "presa" -> listName, items[]).`,
    `- delete_transaction: annulla/elimina spesa o entrata ("annulla ultima spesa", "elimina spesa da..." -> title, txType, amountEur, dateISO solo se detta, isLatest).`,
    `- delete_agenda: annulla/elimina impegno ("annulla dentista domani", "togli impegno..." -> title, dateISO solo se detta, slot, time, isLatest).`,
    `- body_metric: registra peso (weightKg, dateISO, note).`,
    `Comando: "${cleanPrompt}"`,
  ].join('\n');

  try {
    const response = await ai.interactions.create({
      model: getGeminiModelName(),
      store: false,
      input: compactSystemPrompt,
      generation_config: {
        thinking_level: 'minimal',
        temperature: 0.1,
        max_output_tokens: 320,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CORE_ASSISTANT_SCHEMA,
      },
    });

    const rawText = response.output_text;
    if (!rawText) {
      throw new Error('Nessuna risposta ricevuta da Gemini.');
    }

    return parseCoreAssistantResponse(rawText, ctx);
  } catch (err) {
    throw mapGeminiError(err);
  }
}

async function resolveItemsForList(
  uid: string,
  listCode: string,
  pinnedListCode?: string,
  pinnedItems?: ListItem[]
): Promise<ListItem[]> {
  if (listCode === pinnedListCode && pinnedItems && pinnedItems.length > 0) {
    return pinnedItems;
  }
  const cached = dataCache.getListItems(uid, listCode);
  if (cached) return cached;

  const fresh = await fetchListItems(listCode);
  dataCache.setListItems(uid, listCode, fresh);
  return fresh;
}

function patchCachedListItem(
  uid: string,
  listCode: string,
  itemId: string,
  patch: Partial<ListItem>
): void {
  const cached = dataCache.getListItems(uid, listCode);
  if (!cached) return;
  dataCache.setListItems(
    uid,
    listCode,
    cached.map((item) => (item.id === itemId ? { ...item, ...patch } : item))
  );
}

/**
 * Esegue su Firestore tutte le azioni validate e restituisce riepilogo + token Undo.
 */
export async function executeCoreActions(params: {
  uid: string;
  nickname: string;
  actions: CoreAction[];
  lists?: SharedList[];
  pinnedList?: SharedList;
  pinnedItems?: ListItem[];
  transactions?: Transaction[];
  currentWeekEvents?: AgendaEvent[];
}): Promise<CoreExecutionSummary> {
  const {
    uid,
    actions,
    lists = [],
    pinnedList,
    pinnedItems = [],
    transactions = [],
    currentWeekEvents = [],
  } = params;

  const results: CoreExecutionResultItem[] = [];
  const undoRecords: UndoRecord[] = [];
  const missingReasons: string[] = [];

  for (const action of actions) {
    if (action.kind === 'transaction') {
      const id = await saveTransaction(uid, {
        accountId: action.accountId,
        type: action.txType,
        amountCents: action.amountCents,
        category: action.category,
        date: action.dateISO,
        title: action.title,
        ...(action.note ? { note: action.note } : {}),
      });
      undoRecords.push({ kind: 'transaction', id });
      const eur = (action.amountCents / 100).toFixed(2).replace('.', ',');
      const sign = action.txType === 'income' ? '+' : '-';
      results.push({
        kind: 'transaction',
        moduleLabel: 'Portafoglio',
        headline: `${sign}${eur} € · ${action.title}`,
        detail: `${action.category} · Conto ${action.accountName}`,
      });
    } else if (action.kind === 'agenda') {
      const id = await saveAgendaEvent(uid, {
        dateISO: action.dateISO,
        slot: action.slot,
        title: action.title,
        ...(action.time ? { time: action.time } : {}),
      });
      undoRecords.push({ kind: 'agenda', id });
      const slotLabel =
        action.slot === 'mattina'
          ? 'Mattina'
          : action.slot === 'pome'
          ? 'Pomeriggio'
          : 'Sera';
      results.push({
        kind: 'agenda',
        moduleLabel: 'Impegni',
        headline: action.title,
        detail: `${action.dateISO} · ${action.time || slotLabel}`,
      });
    } else if (action.kind === 'list_items') {
      for (const itemText of action.items) {
        const itemId = await addListItem(action.listCode, itemText, undefined, uid);
        undoRecords.push({ kind: 'list_item', listCode: action.listCode, itemId });
      }
      results.push({
        kind: 'list_items',
        moduleLabel: 'Liste',
        headline: action.items.join(', '),
        detail: `Aggiunto a "${action.listName}"`,
      });
    } else if (action.kind === 'body_metric') {
      await saveBodyEntry(uid, {
        dateISO: action.dateISO,
        weightKg: action.weightKg,
        ...(action.note ? { note: action.note } : {}),
      });
      undoRecords.push({ kind: 'body_metric', id: action.dateISO });
      results.push({
        kind: 'body_metric',
        moduleLabel: 'Benessere · Peso',
        headline: `${formatWeightKg(action.weightKg)} kg`,
        detail: `Registrato per ${action.dateISO}`,
      });
    } else if (action.kind === 'complete_list_items') {
      const listsToSearch: SharedList[] = action.explicitListSpecified
        ? lists.filter((l) => l.code === action.listCode)
        : [
            ...lists.filter((l) => l.code === action.listCode),
            ...lists.filter((l) => l.code !== action.listCode),
          ];

      const resolvedLists =
        listsToSearch.length > 0
          ? listsToSearch
          : [{ code: action.listCode, name: action.listName } as SharedList];

      const checkedNames: string[] = [];
      let usedListName = action.listName;

      for (const queryItem of action.items) {
        let matched: { list: SharedList; item: ListItem } | null = null;

        for (const candidateList of resolvedLists) {
          const listItems = await resolveItemsForList(
            uid,
            candidateList.code,
            pinnedList?.code,
            pinnedItems
          );
          const hit = findMatchingListItem(listItems, queryItem);
          if (hit) {
            matched = { list: candidateList, item: hit };
            break;
          }
        }

        if (matched) {
          await toggleItemChecked(matched.list.code, matched.item.id, true);
          patchCachedListItem(uid, matched.list.code, matched.item.id, { checked: true });
          undoRecords.push({
            kind: 'uncheck_list_item',
            listCode: matched.list.code,
            itemId: matched.item.id,
          });
          checkedNames.push(matched.item.text);
          usedListName = matched.list.name;
        }
      }

      if (checkedNames.length > 0) {
        results.push({
          kind: 'complete_list_items',
          moduleLabel: 'Liste · Completati',
          headline: checkedNames.join(', '),
          detail: `Spuntato in "${usedListName}"`,
        });
      } else {
        missingReasons.push(
          `Nessuna voce da spuntare trovata per: ${action.items.join(', ')}.`
        );
      }
    } else if (action.kind === 'delete_transaction') {
      const matchedTx = findMatchingTransaction(transactions, action);
      if (matchedTx) {
        await deleteTransaction(uid, matchedTx.id);
        undoRecords.push({ kind: 'restore_transaction', transaction: matchedTx });
        const eur = (matchedTx.amountCents / 100).toFixed(2).replace('.', ',');
        const sign = matchedTx.type === 'income' ? '+' : '-';
        results.push({
          kind: 'delete_transaction',
          moduleLabel: 'Portafoglio · Eliminato',
          headline: `${sign}${eur} € · ${matchedTx.title || matchedTx.category}`,
          detail: `${matchedTx.date} · Rimossa dal Portafoglio`,
        });
      } else {
        missingReasons.push('Nessun movimento corrispondente trovato nel Portafoglio.');
      }
    } else if (action.kind === 'delete_agenda') {
      let pool = currentWeekEvents;
      if (action.dateISO && !currentWeekEvents.some((e) => e.dateISO === action.dateISO)) {
        const fetched = await fetchEventsByDateRange(uid, action.dateISO, action.dateISO);
        if (fetched.length > 0) {
          pool = fetched;
        }
      }

      const matchedEvt = findMatchingAgendaEvent(pool, action);
      if (matchedEvt) {
        await deleteAgendaEvent(uid, matchedEvt.id);
        undoRecords.push({ kind: 'restore_agenda', event: matchedEvt });
        const slotLabel =
          matchedEvt.slot === 'mattina'
            ? 'Mattina'
            : matchedEvt.slot === 'pome'
            ? 'Pomeriggio'
            : 'Sera';
        results.push({
          kind: 'delete_agenda',
          moduleLabel: 'Impegni · Eliminato',
          headline: matchedEvt.title,
          detail: `${matchedEvt.dateISO} · ${matchedEvt.time || slotLabel} (rimosso)`,
        });
      } else {
        missingReasons.push('Nessun impegno corrispondente trovato in Agenda.');
      }
    }
  }

  if (results.length === 0 && missingReasons.length > 0) {
    throw new Error(missingReasons.join(' '));
  }

  return { results, undoRecords };
}

/**
 * Annulla o ripristina le operazioni appena eseguite da Inserisci con Core.
 */
export async function undoCoreActions(uid: string, undoRecords: UndoRecord[]): Promise<void> {
  for (const rec of undoRecords) {
    if (rec.kind === 'transaction') {
      await deleteTransaction(uid, rec.id);
    } else if (rec.kind === 'agenda') {
      await deleteAgendaEvent(uid, rec.id);
    } else if (rec.kind === 'list_item') {
      await softDeleteItem(rec.listCode, rec.itemId);
      patchCachedListItem(uid, rec.listCode, rec.itemId, { deleted: true });
    } else if (rec.kind === 'body_metric') {
      await deleteBodyEntry(uid, rec.id);
    } else if (rec.kind === 'uncheck_list_item') {
      await toggleItemChecked(rec.listCode, rec.itemId, false);
      patchCachedListItem(uid, rec.listCode, rec.itemId, { checked: false });
    } else if (rec.kind === 'restore_transaction') {
      await saveTransaction(uid, rec.transaction, rec.transaction.id);
    } else if (rec.kind === 'restore_agenda') {
      await saveAgendaEvent(uid, rec.event, rec.event.id);
    }
  }
}
