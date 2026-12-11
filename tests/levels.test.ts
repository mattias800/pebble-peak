import { describe, expect, it } from 'vitest';
import { LEVEL_ORDER, LEVELS, starfruitIds, TOTAL_STARFRUIT } from '../src/game/levels';
import { LevelMap, roomWidth } from '../src/game/world/levelMap';
import { overlaps } from '../src/engine/math';

const count = (rows: readonly string[], ch: string) => rows.join('').split(ch).length - 1;

describe.each(LEVEL_ORDER)('level %s', (id) => {
  const def = LEVELS[id];
  const map = new LevelMap(def);

  it('has exactly one start marker', () => {
    expect(def.rooms.reduce((n, r) => n + count(r.map, 'P'), 0)).toBe(1);
  });

  it('has a checkpoint in every room', () => {
    for (const room of map.rooms) expect(room.respawns.length, `room ${room.index}`).toBeGreaterThan(0);
  });

  it('has rooms at least one screen big', () => {
    for (const room of def.rooms) {
      expect(roomWidth(room)).toBeGreaterThanOrEqual(40);
      expect(room.map.length).toBeGreaterThanOrEqual(23);
    }
  });

  it('has no overlapping rooms', () => {
    for (const a of map.rooms) {
      for (const b of map.rooms) {
        if (a !== b) expect(overlaps(a.rect, b.rect), `rooms ${a.index}/${b.index}`).toBe(false);
      }
    }
  });

  it('connects every room to another room', () => {
    if (map.rooms.length === 1) return;
    for (const a of map.rooms) {
      const touching = map.rooms.some((b) => b !== a && overlaps({ x: a.rect.x - 1, y: a.rect.y - 1, w: a.rect.w + 2, h: a.rect.h + 2 }, b.rect));
      expect(touching, `room ${a.index}`).toBe(true);
    }
  });

  it('defines text for every message block, NPC and trigger', () => {
    for (const room of def.rooms) {
      expect(room.messages?.length ?? 0).toBe(count(room.map, '!'));
      expect(room.npcs?.length ?? 0).toBe(count(room.map, 'n'));
      expect(room.triggers?.length ?? 0).toBe(count(room.map, 't'));
    }
  });

  it('can be finished', () => {
    const all = def.rooms.map((r) => r.map.join('')).join('');
    const finish = id === 'grotto' ? 'S' : id === 'summit' ? 'Z' : 'G';
    expect(all).toContain(finish);
  });

  it('has a start position with ground under it', () => {
    const start = map.rooms.flatMap((r) => r.spawns).find((s) => s.kind === 'start')!;
    expect(map.isSolid(start.x / 8, start.y / 8 + 1)).toBe(true);
  });

  it('has ground or a platform under every checkpoint', () => {
    for (const room of map.rooms) {
      for (const r of room.respawns) {
        const tx = Math.floor(r.x / 8);
        const ty = r.y / 8;
        const below = map.get(tx, ty);
        expect(map.isSolid(tx, ty) || below === 4, `${id} room ${room.index} checkpoint ${tx},${ty}`).toBe(true);
      }
    }
  });
});

describe('levels overall', () => {
  it('hides a key and a keyhole in the cliffs (secret exit)', () => {
    const all = LEVELS.cliffs.rooms.map((r) => r.map.join('')).join('');
    expect(all).toContain('k');
    expect(all).toContain('K');
  });

  it('has a handful of starfruit to find', () => {
    expect(TOTAL_STARFRUIT).toBeGreaterThanOrEqual(8);
    for (const id of LEVEL_ORDER) expect(starfruitIds(LEVELS[id]).length).toBeGreaterThan(0);
  });
});
