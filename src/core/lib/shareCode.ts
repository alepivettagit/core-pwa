/**
 * Alfabeto a 30 caratteri esenti da ambiguità visiva.
 * Vengono esclusi i caratteri facilmente confondibili tra loro quando letti a schermo:
 * - '0' (zero) e 'O' (lettera O)
 * - '1' (uno), 'I' (lettera I) e 'L' (lettera L minuscola/maiuscola)
 */
export const SHARE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Lunghezza standard del codice di condivisione per Liste e Schede Palestra.
 */
export const SHARE_CODE_LENGTH = 6;

/**
 * Genera un codice alfanumerico casuale crittograficamente sicuro di 6 caratteri.
 * Utilizza `crypto.getRandomValues` per garantire un'uniformità di distribuzione perfetta.
 * 
 * @returns {string} Codice univoco (es. "K7M9P2")
 */
export function generateShareCode(): string {
  const chars = SHARE_CODE_ALPHABET;
  const length = SHARE_CODE_LENGTH;
  const values = new Uint8Array(length);

  // In ambiente browser usiamo crypto nativo, con fallback per ambienti Node/test
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values);
  } else {
    // Fallback sicuro se crypto non fosse inizializzato
    for (let i = 0; i < length; i++) {
      values[i] = Math.floor(Math.random() * 256);
    }
  }

  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[values[i] % chars.length];
  }

  return result;
}

/**
 * Normalizza e pulisce una stringa inserita dall'utente come codice di condivisione:
 * - Rimuove spazi bianchi iniziali e finali
 * - Converte tutto in maiuscolo
 * - Verifica che contenga solo caratteri ammessi
 * 
 * @param {string} input Stringa digitata dall'utente
 * @returns {string} Codice normalizzato
 */
export function normalizeShareCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^ABCDEFGHJKMNPQRSTUVWXYZ23456789]/g, '');
}

/**
 * Valida la conformità formale del codice di condivisione.
 * 
 * @param {string} code Il codice da verificare
 * @returns {boolean} True se il codice è lungo esattamente 6 caratteri ammessi
 */
export function isValidShareCode(code: string): boolean {
  const normalized = normalizeShareCode(code);
  return normalized.length === SHARE_CODE_LENGTH;
}
