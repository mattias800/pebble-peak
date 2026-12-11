import { describe, expect, it } from 'vitest';
import { type Action, ScriptedInput } from '../src/engine/input';
import { STEP } from '../src/engine/loop';
import { Flyer, Walker } from '../src/game/entities/enemies';
import { Player } from '../src/game/entities/player';
import { LEVELS } from '../src/game/levels';
import type { LevelId } from '../src/game/levels/types';
import { World } from '../src/game/world/world';

/**
 * Simulates the trickiest moves of each level on the real maps, so a level
 * edit that makes a required jump impossible fails the build.
 */

interface Step {
  hold: Action[];
  /** Run for this many frames... */
  frames?: number;
  /** ...or until this holds (max 300 frames). */
  until?: (w: World) => boolean;
}

function setup(level: LevelId, room: number, tx: number, ty: number, switchOn = false): World {
  const world = new World(LEVELS[level], { switchOn, savedBerries: new Set(), flags: new Set() });
  const r = world.map.rooms[room];
  world.room = r;
  world.player = Player.atFeet(r.rect.x + tx * 8 + 4, r.rect.y + ty * 8 + 8);
  world.respawn = { x: world.player.cx, y: world.player.bottom };
  world.entities = [];
  // Respawn entities for the chosen room by forcing a death-free reset.
  (world as unknown as { spawnRoomEntities(): void }).spawnRoomEntities();
  // Geometry only: critters are dodged by the player, not by the script.
  world.entities = world.entities.filter((e) => !(e instanceof Walker || e instanceof Flyer));
  world.snapCamera();
  return world;
}

function play(world: World, steps: Step[]): void {
  const input = new ScriptedInput();
  for (const step of steps) {
    input.releaseAll().hold(...step.hold);
    const max = step.frames ?? 300;
    for (let i = 0; i < max; i++) {
      if (step.until && step.until(world)) break;
      input.tick();
      world.update(STEP, input);
      if (world.deaths > 0) throw new Error(`died during step ${JSON.stringify(step.hold)} at ${world.player.x},${world.player.y}`);
    }
  }
}

/** Run frames until the player is standing still on the ground (and not transitioning). */
const settle: Step = { hold: [], until: (w) => w.player.onGround && !w.transitioning && Math.abs(w.player.vy) < 1, frames: 240 };

const tileX = (w: World, room: number) => Math.floor((w.player.cx - w.map.rooms[room].rect.x) / 8);
const tileY = (w: World, room: number) => (w.player.bottom - w.map.rooms[room].rect.y) / 8;

describe('required moves', () => {
  it('meadow: jump + dash across the spike gap onto the plateau', () => {
    const w = setup('meadow', 0, 36, 15);
    play(w, [settle, { hold: ['right', 'jump'], frames: 16 }, { hold: ['right', 'dash'], frames: 2 }, { hold: ['right'], frames: 40 }, settle]);
    expect(tileX(w, 0)).toBeGreaterThanOrEqual(47);
    expect(tileY(w, 0)).toBe(17);
  });

  it('meadow: the spring reaches the starfruit ledge with a dash', () => {
    const w = setup('meadow', 2, 19, 18);
    play(w, [settle, { hold: ['right'], until: (x) => x.player.vy < -100 }, { hold: [], frames: 18 }, { hold: ['up', 'right', 'dash'], frames: 2 }, { hold: ['right'], frames: 10 }, settle]);
    expect(tileY(w, 2)).toBe(13);
  });

  it('cliffs: the spring at the top of the first room lands in the room above', () => {
    const w = setup('cliffs', 0, 31, 3);
    play(w, [settle, { hold: ['right'], until: (x) => x.player.vy < -100 }, { hold: [], frames: 200, until: (x) => x.room.index === 1 && x.player.onGround && !x.transitioning }]);
    expect(w.room.index).toBe(1);
    expect(tileY(w, 1)).toBe(21);
  });

  it('cliffs: the spring in the middle room lands in the top room', () => {
    const w = setup('cliffs', 1, 8, 3);
    play(w, [settle, { hold: ['left'], until: (x) => x.player.vy < -100 }, { hold: [], frames: 200, until: (x) => x.room.index === 2 && x.player.onGround && !x.transitioning }]);
    expect(w.room.index).toBe(2);
    expect(tileY(w, 2)).toBe(21);
  });

  it('cliffs: spring + up-dash reaches the keyhole ledge', () => {
    const w = setup('cliffs', 2, 34, 19);
    play(w, [
      settle,
      { hold: ['right'], until: (x) => x.player.vy < -100 },
      { hold: [], frames: 16 },
      { hold: ['up', 'dash'], frames: 2 },
      { hold: ['right'], frames: 30 },
      settle,
    ]);
    expect(tileY(w, 2), `at ${tileX(w, 2)},${tileY(w, 2)}`).toBe(9);
  });

  it('ridge: a sprinting jump clears the first gap', () => {
    const w = setup('ridge', 0, 3, 18);
    play(w, [settle, { hold: ['right', 'grab'], until: (x) => x.player.x + x.player.w >= 12 * 8 - 1 }, { hold: ['right', 'jump'], frames: 30 }, { hold: ['right'], frames: 20 }, settle]);
    expect(tileX(w, 0)).toBeGreaterThanOrEqual(21);
    expect(tileY(w, 0)).toBe(19);
  });

  it('ridge: spring, dash, crystal, dash climbs into the upper room', () => {
    const w = setup('ridge', 0, 65, 9);
    play(w, [
      settle,
      { hold: ['right'], until: (x) => x.player.vy < -100 },
      { hold: [], frames: 20 },
      { hold: ['up', 'dash'], frames: 2 },
      { hold: [], frames: 12 },
      { hold: ['up', 'dash'], frames: 2 },
      { hold: [], frames: 240, until: (x) => x.room.index === 1 && x.player.onGround && !x.transitioning },
    ]);
    expect(w.room.index).toBe(1);
    expect(tileY(w, 1)).toBe(28);
  });

  it('summit: spring + up-dash reaches the second fog room', () => {
    const w = setup('summit', 0, 12, 5);
    play(w, [
      settle,
      { hold: ['right'], until: (x) => x.player.vy < -100 },
      { hold: [], until: (x) => x.room.index === 1 && !x.transitioning },
      { hold: ['up', 'dash'], frames: 2 },
      { hold: [], frames: 240, until: (x) => x.room.index === 1 && x.player.onGround && !x.transitioning },
    ]);
    expect(w.room.index, `at ${tileX(w, 1)},${tileY(w, 1)}`).toBe(1);
    expect(tileY(w, 1), `at ${tileX(w, 1)},${tileY(w, 1)}`).toBe(37);
  });

  it('grotto: jump + dash from the entrance ledge reaches the first pillar', () => {
    const w = setup('grotto', 0, 3, 19);
    play(w, [
      settle,
      { hold: ['right'], until: (x) => x.player.x + x.player.w >= 10 * 8 - 1 },
      { hold: ['right', 'jump'], frames: 14 },
      { hold: ['right', 'up', 'dash'], frames: 2 },
      { hold: ['right'], frames: 8 },
      { hold: [], frames: 120, until: (x) => x.player.onGround },
    ]);
    expect(tileY(w, 0), `at ${tileX(w, 0)},${tileY(w, 0)}`).toBe(16);
  });

  it('cliffs: the tall wall can be climbed from the first block', () => {
    const w = setup('cliffs', 0, 14, 14);
    play(w, [
      settle,
      { hold: ['right'], until: (x) => x.player.x + x.player.w >= 16 * 8 - 1 },
      { hold: ['right', 'jump'], frames: 20 },
      { hold: ['right', 'grab'], until: (x) => x.player.state === 'climb' },
      { hold: ['right', 'grab', 'up'], until: (x) => x.player.state !== 'climb', frames: 200 },
      { hold: ['right'], frames: 8 },
      settle,
    ]);
    expect(tileY(w, 0), `at ${tileX(w, 0)},${tileY(w, 0)}`).toBe(6);
  });
});
