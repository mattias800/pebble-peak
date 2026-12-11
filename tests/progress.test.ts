import { describe, expect, it } from 'vitest';
import { noteToFreq, parsePattern } from '../src/engine/audio';
import { MUSIC } from '../src/game/audio/music';
import { isPathOpen, pickPath, PATHS, unrevealedPaths } from '../src/game/map/worldMap';
import { migrate, newSave, recordClear, SaveStore } from '../src/game/save';
import { DIALOGUE } from '../src/game/story/dialogue';
import { LEVEL_ORDER, LEVELS } from '../src/game/levels';

describe('save data', () => {
  it('records clears, starfruit and totals', () => {
    const save = newSave();
    recordClear(save, 'meadow', 'normal', { berries: ['a', 'b'], coins: 10, deaths: 3 });
    recordClear(save, 'meadow', 'normal', { berries: ['b'], coins: 5, deaths: 1 });
    expect(save.cleared.meadow?.normal).toBe(true);
    expect(save.berries).toEqual(['a', 'b']);
    expect(save.coins).toBe(15);
    expect(save.deaths).toBe(4);
  });

  it('round-trips through storage and fills in missing fields', () => {
    const mem = new Map<string, string>();
    const store = new SaveStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) });
    const save = newSave();
    save.coins = 42;
    store.save(save);
    expect(store.load()?.coins).toBe(42);
    expect(migrate({ version: 1, coins: 7 })?.flags).toEqual([]);
    expect(migrate({ version: 99 })).toBeNull();
  });
});

describe('world map', () => {
  it('starts with only the first path open', () => {
    const save = newSave();
    expect(PATHS.filter((p) => isPathOpen(p, save)).map((p) => p.id)).toEqual(['camp-meadow']);
  });

  it('opens the secret grotto path only via the secret exit', () => {
    const save = newSave();
    recordClear(save, 'meadow', 'normal', { berries: [], coins: 0, deaths: 0 });
    recordClear(save, 'cliffs', 'normal', { berries: [], coins: 0, deaths: 0 });
    expect(unrevealedPaths(save).map((p) => p.id)).toEqual(['meadow-cliffs', 'cliffs-ridge']);
    recordClear(save, 'cliffs', 'secret', { berries: [], coins: 0, deaths: 0 });
    expect(unrevealedPaths(save).map((p) => p.id)).toContain('cliffs-grotto');
  });

  it('picks paths by direction', () => {
    const save = newSave();
    expect(pickPath('camp', 1, 0, save)?.to).toBe('meadow');
    expect(pickPath('camp', -1, 0, save)).toBeNull();
    expect(pickPath('meadow', -1, 0, save)?.to).toBe('camp');
  });
});

describe('content', () => {
  it('has every referenced dialogue', () => {
    const ids = new Set<string>(['campIntro', 'campAgain', 'campAfterSwitch', 'campFinished', 'switchPressed', 'summitEnd']);
    for (const id of LEVEL_ORDER) {
      const def = LEVELS[id];
      if (def.intro) ids.add(def.intro);
      for (const room of def.rooms) {
        room.npcs?.forEach((n) => ids.add(n.dialogue));
        room.triggers?.forEach((t) => ids.add(t));
      }
    }
    for (const id of ids) expect(DIALOGUE[id], id).toBeDefined();
  });

  it('parses music patterns', () => {
    expect(noteToFreq('A4')).toBeCloseTo(440);
    expect(noteToFreq('C#5')).toBeCloseTo(554.37, 1);
    expect(parsePattern('C4 . . E4 - G4').notes).toEqual([
      { step: 0, len: 3, token: 'C4' },
      { step: 3, len: 1, token: 'E4' },
      { step: 5, len: 1, token: 'G4' },
    ]);
    for (const song of Object.values(MUSIC)) {
      expect(parsePattern(song.lead).steps).toBe(parsePattern(song.bass).steps);
      for (const n of parsePattern(song.lead).notes) expect(noteToFreq(n.token), n.token).not.toBeNull();
    }
  });
});
