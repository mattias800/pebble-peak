import { describe, expect, it } from 'vitest';
import { ScriptedInput } from '../src/engine/input';
import { STEP } from '../src/engine/loop';
import type { LevelDef } from '../src/game/levels/types';
import { World } from '../src/game/world/world';

/** A flat test room 60 tiles wide with a wall on the right. */
function testWorld(extraRows: Record<number, string> = {}): World {
  const rows: string[] = [];
  for (let y = 0; y < 23; y++) {
    if (y >= 19) rows.push('#'.repeat(60));
    else rows.push(extraRows[y] ?? '.'.repeat(56) + '####');
  }
  rows[18] = rows[18].slice(0, 4) + 'P' + rows[18].slice(5);
  const def: LevelDef = { id: 'meadow', name: 'Test', subtitle: '', theme: 'meadow', music: 'map', rooms: [{ x: 0, y: 0, map: rows }] };
  return new World(def, { switchOn: false, savedBerries: new Set(), flags: new Set() });
}

function run(world: World, input: ScriptedInput, frames: number, each?: () => void): void {
  for (let i = 0; i < frames; i++) {
    input.tick();
    world.update(STEP, input);
    each?.();
  }
}

describe('player movement', () => {
  it('stands on the ground at the start', () => {
    const world = testWorld();
    const input = new ScriptedInput();
    run(world, input, 10);
    expect(world.player.bottom).toBe(19 * 8);
    expect(world.player.onGround).toBe(true);
  });

  it('jumps roughly three tiles high when holding jump', () => {
    const world = testWorld();
    const input = new ScriptedInput();
    run(world, input, 5);
    const ground = world.player.bottom;
    let peak = ground;
    input.hold('jump');
    run(world, input, 60, () => (peak = Math.min(peak, world.player.bottom)));
    const height = ground - peak;
    expect(height).toBeGreaterThan(22);
    expect(height).toBeLessThan(36);
  });

  it('jumps lower on a short tap', () => {
    const world = testWorld();
    const input = new ScriptedInput();
    run(world, input, 5);
    const ground = world.player.bottom;
    let peak = ground;
    input.hold('jump');
    run(world, input, 2);
    input.release('jump');
    run(world, input, 60, () => (peak = Math.min(peak, world.player.bottom)));
    expect(ground - peak).toBeLessThan(16);
  });

  it('runs right and stops at walls', () => {
    const world = testWorld();
    const input = new ScriptedInput().hold('right');
    run(world, input, 400);
    expect(world.player.x + world.player.w).toBe(56 * 8);
  });

  it('dashes, spending the dash until landing', () => {
    const world = testWorld();
    const input = new ScriptedInput();
    run(world, input, 5);
    input.hold('jump');
    run(world, input, 8);
    const startX = world.player.x;
    input.hold('right', 'dash');
    run(world, input, 2);
    expect(world.player.state).toBe('dash');
    expect(world.player.dashes).toBe(0);
    input.releaseAll();
    run(world, input, 12);
    expect(world.player.x - startX).toBeGreaterThan(30);
    run(world, input, 90);
    expect(world.player.onGround).toBe(true);
    expect(world.player.dashes).toBe(1);
  });

  it('can grab and climb a wall', () => {
    const world = testWorld();
    const input = new ScriptedInput().hold('right');
    run(world, input, 400);
    input.hold('grab', 'up');
    run(world, input, 30);
    expect(world.player.state).toBe('climb');
    expect(world.player.bottom).toBeLessThan(19 * 8 - 8);
  });

  it('dies on spikes and respawns at the checkpoint', () => {
    const world = testWorld();
    // Put spikes right next to the start.
    const map = world.map;
    map.set(8, 18, 5);
    const input = new ScriptedInput().hold('right');
    run(world, input, 60);
    expect(world.deaths).toBe(1);
    input.releaseAll();
    run(world, input, 90);
    expect(world.player.state).toBe('normal');
    expect(Math.abs(world.player.cx - world.respawn.x)).toBeLessThan(4);
  });
});
