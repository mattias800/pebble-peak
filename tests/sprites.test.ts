import { describe, expect, it } from 'vitest';
import { ALL_SPRITES, PALETTE } from '../src/game/art/sprites';

describe('sprite data', () => {
  it.each(Object.entries(ALL_SPRITES))('%s has equal rows and known colours', (_name, rows) => {
    const width = rows[0].length;
    for (const row of rows) {
      expect(row.length).toBe(width);
      for (const ch of row) if (ch !== '.') expect(PALETTE[ch], `char ${ch}`).toBeDefined();
    }
  });
});
