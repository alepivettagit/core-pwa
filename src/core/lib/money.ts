/**
 * Formattatore valutario standard per l'Italia (EUR).
 * Configuriamo min/max a 2 cifre decimali fisse per garantire coerenza visiva.
 */
const euroFormatter = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Converte un importo memorizzato come intero in centesimi in una stringa formattata (es. "12,50 €").
 * L'uso dei centesimi previene tutti i tipici errori di arrotondamento floating-point di JavaScript (0.1 + 0.2 = 0.30000000000000004).
 * 
 * @param {number} cents Importo in centesimi (es. 1250)
 * @returns {string} Stringa formattata (es. "12,50 €")
 */
export function formatCents(cents: number): string {
  if (!Number.isFinite(cents)) return euroFormatter.format(0);
  return euroFormatter.format(cents / 100);
}

/**
 * Converte una stringa digitata dall'utente (es. "15,99" o "15.99" o "15") in centesimi interi.
 * Gestisce sia il punto sia la virgola come separatore decimale italiano.
 * 
 * @param {string} input Stringa inserita dall'utente
 * @returns {number} Centesimi arrotondati all'intero più vicino
 */
export function parseToCents(input: string): number {
  if (!input) return 0;
  let normalized = input.trim();
  // In formato italiano con separatore migliaia e virgola decimale (es. "1.250,50"),
  // rimuove i punti delle migliaia prima di convertire la virgola in punto.
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '');
  }
  const cleaned = normalized.replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  if (isNaN(parsed)) return 0;
  return Math.round(parsed * 100);
}

/**
 * Restituisce l'importo formattato con segno esplicito (+12,50 € o -5,00 €),
 * utile per evidenziare immediatamente entrate e uscite nelle liste movimenti.
 * 
 * @param {number} cents Importo in centesimi
 * @param {'expense' | 'income' | 'transfer'} type Tipo di movimento
 * @returns {string}
 */
export function formatSignedCents(cents: number, type: 'expense' | 'income' | 'transfer'): string {
  const formatted = formatCents(Math.abs(cents));
  if (type === 'income') return `+${formatted}`;
  if (type === 'expense') return `-${formatted}`;
  return formatted;
}
