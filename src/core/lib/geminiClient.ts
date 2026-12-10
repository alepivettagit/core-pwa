import type { GoogleGenAI } from '@google/genai';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey = '';

/**
 * Restituisce un'istanza singleton memoizzata del client GoogleGenAI per la chiave corrente.
 */
export async function getGeminiClient(): Promise<GoogleGenAI> {
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error(
      'Chiave API Gemini non configurata (VITE_GEMINI_API_KEY mancante in .env.local).'
    );
  }
  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }
  const { GoogleGenAI: GoogleGenAICtor } = await import('@google/genai');
  cachedClient = new GoogleGenAICtor({ apiKey, apiVersion: 'v1beta' });
  cachedApiKey = apiKey;
  return cachedClient;
}

/**
 * Restituisce il nome del modello Gemini configurato o il default dell'app.
 */
export function getGeminiModelName(defaultModel = DEFAULT_GEMINI_MODEL): string {
  return (import.meta.env.VITE_GEMINI_MODEL || defaultModel).trim() || defaultModel;
}

/**
 * Normalizza gli errori dell'API Gemini in messaggi comprensibili per l'utente italiano.
 */
export function mapGeminiError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/403|referer|referrer|permission_denied/i.test(msg)) {
    return new Error(
      'Accesso API Gemini bloccato su questo dominio (verifica le restrizioni HTTP Referrer della chiave).'
    );
  }
  if (/429|quota|rate/i.test(msg)) {
    return new Error('Limite richieste Gemini raggiunto temporaneamente. Riprova tra poco.');
  }
  if (/network|failed to fetch|offline/i.test(msg)) {
    return new Error('Connessione assente: impossibile contattare Gemini.');
  }
  return err instanceof Error ? err : new Error(msg);
}
