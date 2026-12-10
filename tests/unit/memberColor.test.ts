import { describe, it, expect } from 'vitest';
import { getMemberColor, MEMBER_COLORS } from '../../src/core/lib/memberColor';

describe('memberColor utility', () => {
  it('restituisce sempre lo stesso colore in modo deterministico per lo stesso UID', () => {
    const uidA = 'user_12345_abc';
    const color1 = getMemberColor(uidA);
    const color2 = getMemberColor(uidA);

    expect(color1).toEqual(color2);
    expect(color1.text).toBe(color2.text);
  });

  it('restituisce colori validi appartenenti alla palette', () => {
    const sampleUIDs = ['uid1', 'uid2', 'uid3', 'user_xyz', 'ale_pivetta'];
    for (const uid of sampleUIDs) {
      const color = getMemberColor(uid);
      expect(MEMBER_COLORS).toContainEqual(color);
      expect(color.bg).toBeDefined();
      expect(color.text).toBeDefined();
      expect(color.border).toBeDefined();
    }
  });

  it('gestisce UID vuoto con il colore di fallback', () => {
    const color = getMemberColor('');
    expect(color).toEqual(MEMBER_COLORS[0]);
  });
});
