import { describe, it, expect } from 'vitest';
import {
  generateShareCode,
  isValidShareCode,
  normalizeShareCode,
  SHARE_CODE_ALPHABET,
  SHARE_CODE_LENGTH,
} from '../../src/core/lib/shareCode';

describe('shareCode utility', () => {
  it('genera un codice lungo esattamente 6 caratteri', () => {
    const code = generateShareCode();
    expect(code).toHaveLength(SHARE_CODE_LENGTH);
  });

  it('genera caratteri appartenenti unicamente all\'alfabeto non ambiguo', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateShareCode();
      for (const char of code) {
        expect(SHARE_CODE_ALPHABET).toContain(char);
      }
    }
  });

  it('non contiene mai i caratteri ambigui 0, O, 1, I, L', () => {
    const forbidden = ['0', 'O', '1', 'I', 'L'];
    for (let i = 0; i < 100; i++) {
      const code = generateShareCode();
      for (const f of forbidden) {
        expect(code).not.toContain(f);
      }
    }
  });

  it('normalizza correttamente le stringhe inserite dall\'utente', () => {
    expect(normalizeShareCode('  k7m9p2  ')).toBe('K7M9P2');
    expect(normalizeShareCode('abc-def!')).toBe('ABCDEF');
  });

  it('valida correttamente codici validi e non validi', () => {
    expect(isValidShareCode('K7M9P2')).toBe(true);
    expect(isValidShareCode('k7m9p2')).toBe(true);
    expect(isValidShareCode('SHORT')).toBe(false);
    expect(isValidShareCode('TOOLONG123')).toBe(false);
    expect(isValidShareCode('01IL')).toBe(false);
  });
});
