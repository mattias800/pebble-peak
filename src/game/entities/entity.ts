import type { Draw } from '../../engine/draw';
import type { Rect } from '../../engine/math';
import type { Art } from '../art/art';
import type { World } from '../world/world';

/**
 * Base class for everything that lives in a room besides the player and the
 * tiles. Entities are spawned when their room is entered and discarded when
 * it is left or reset.
 */
export abstract class Entity implements Rect {
  removed = false;
  /** Draw order: lower first. */
  depth = 0;

  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
  ) {}

  get cx(): number {
    return this.x + this.w / 2;
  }

  get cy(): number {
    return this.y + this.h / 2;
  }

  /** If true the entity survives room changes (e.g. carried items). */
  get persistent(): boolean {
    return false;
  }

  update(_world: World, _dt: number): void {}

  abstract draw(d: Draw, art: Art, time: number): void;
}

/** Common physics for simple walking things: gravity + tile collision. */
export function moveWithTiles(
  e: Rect & { vx: number; vy: number },
  world: World,
  dt: number,
): { hitWall: boolean; onGround: boolean } {
  let hitWall = false;
  let onGround = false;
  const map = world.map;
  const dx = e.vx * dt;
  const stepsX = Math.ceil(Math.abs(dx));
  for (let i = 0; i < stepsX; i++) {
    const step = Math.sign(dx) * Math.min(1, Math.abs(dx) - i);
    if (map.rectSolid(e.x + step, e.y, e.w, e.h)) {
      hitWall = true;
      break;
    }
    e.x += step;
  }
  const dy = e.vy * dt;
  const stepsY = Math.ceil(Math.abs(dy));
  for (let i = 0; i < stepsY; i++) {
    const step = Math.sign(dy) * Math.min(1, Math.abs(dy) - i);
    const blocked =
      map.rectSolid(e.x, e.y + step, e.w, e.h) ||
      (step > 0 && map.oneWayAt(e.x, e.w, Math.ceil(e.y + e.h)) );
    if (blocked) {
      if (step > 0) onGround = true;
      e.vy = 0;
      break;
    }
    e.y += step;
  }
  if (!onGround && e.vy >= 0) {
    onGround = map.rectSolid(e.x, e.y + 1, e.w, e.h) || map.oneWayAt(e.x, e.w, Math.ceil(e.y + e.h));
  }
  return { hitWall, onGround };
}
