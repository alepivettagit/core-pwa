import { describe, it, expect } from 'vitest';
import { formatCents, parseToCents, formatSignedCents } from '../../src/core/lib/money';

describe('money utility', () => {
  it('formatta correttamente gli importi positivi in EUR con virgola italiana', () => {
    // In it-IT: 12,50 € (può includere spazio indivisibile)
    const result = formatCents(1250);
    expect(result).toContain('12,50');
    expect(result).toContain('€');
  });

  it('gestisce correttamente 0 centesimi', () => {
    const result = formatCents(0);
    expect(result).toContain('0,00');
    expect(result).toContain('€');
  });

  it('converte stringhe utente con virgola o punto in centesimi interi', () => {
    expect(parseToCents('12,50')).toBe(1250);
    expect(parseToCents('12.50')).toBe(1250);
    expect(parseToCents('1.250,50')).toBe(125050);
    expect(parseToCents('100')).toBe(10000);
    expect(parseToCents('0,99')).toBe(99);
    expect(parseToCents('0.01')).toBe(1);
    expect(parseToCents('')).toBe(0);
    expect(parseToCents('non valido')).toBe(0);
  });

  it('formatta importi con segno esplicito per entrate e uscite', () => {
    const income = formatSignedCents(5000, 'income');
    expect(income.startsWith('+')).toBe(true);
    expect(income).toContain('50,00');

    const expense = formatSignedCents(2500, 'expense');
    expect(expense.startsWith('-')).toBe(true);
    expect(expense).toContain('25,00');

    const transfer = formatSignedCents(1000, 'transfer');
    expect(transfer.startsWith('+')).toBe(false);
    expect(transfer.startsWith('-')).toBe(false);
  });
});
