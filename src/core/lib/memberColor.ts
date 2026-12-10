/**
 * Palette deterministica di 8 colori pastello per i badge dei partecipanti alle Liste e Schede.
 * I colori offrono un contrasto elevato sia in tema Scuro che in tema Chiaro.
 */
export interface MemberBadgeColor {
  bg: string;
  text: string;
  border: string;
}

export const MEMBER_COLORS: MemberBadgeColor[] = [
  { bg: 'rgba(232, 197, 90, 0.16)', text: '#D4AC38', border: 'rgba(232, 197, 90, 0.35)' }, // Giallo Burro
  { bg: 'rgba(91, 181, 168, 0.16)', text: '#4B9E92', border: 'rgba(91, 181, 168, 0.35)' }, // Salvia
  { bg: 'rgba(232, 155, 108, 0.16)', text: '#D47F4A', border: 'rgba(232, 155, 108, 0.35)' }, // Pesca
  { bg: 'rgba(200, 142, 167, 0.16)', text: '#B57390', border: 'rgba(200, 142, 167, 0.35)' }, // Malva
  { bg: 'rgba(107, 196, 146, 0.16)', text: '#4EA676', border: 'rgba(107, 196, 146, 0.35)' }, // Oliva Menta
  { bg: 'rgba(110, 181, 201, 0.16)', text: '#4E98AD', border: 'rgba(110, 181, 201, 0.35)' }, // Carta da Zucchero
  { bg: 'rgba(229, 115, 123, 0.16)', text: '#C95A62', border: 'rgba(229, 115, 123, 0.35)' }, // Corallo Tenue
  { bg: 'rgba(184, 155, 114, 0.16)', text: '#9A7D52', border: 'rgba(184, 155, 114, 0.35)' }, // Sabbia Dorata
];

/**
 * Calcola un hash numerico semplice ma deterministico a partire da una stringa (es. l'UID utente).
 * Garantisce che lo stesso utente riceva sempre lo stesso identico colore su qualsiasi dispositivo.
 * 
 * @param {string} str Stringa da calcolare (solitamente request.auth.uid)
 * @returns {number} Indice numerico positivo
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0; // Converte in intero a 32 bit
  }
  return Math.abs(hash);
}

/**
 * Restituisce i colori del badge associati in modo deterministico all'UID dell'utente.
 * 
 * @param {string} uid Identificativo univoco utente
 * @returns {MemberBadgeColor} Colori di sfondo, testo e bordo
 */
export function getMemberColor(uid: string): MemberBadgeColor {
  if (!uid) return MEMBER_COLORS[0];
  const index = hashString(uid) % MEMBER_COLORS.length;
  return MEMBER_COLORS[index];
}
