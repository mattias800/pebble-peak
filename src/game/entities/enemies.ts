import type { Draw } from '../../engine/draw';
import { overlaps } from '../../engine/math';
import type { Art, Sprite } from '../art/art';
import { PHYS, TILE } from '../constants';
import type { World } from '../world/world';
import { Entity, moveWithTiles } from './entity';

/**
 * Shared contact rules for critters: land on a stompable one (or dash into
 * it) to squash it, bounce, and get your dash back. Any other touch is fatal.
 */
abstract class Critter extends Entity {
  vx = 0;
  vy = 0;
  dir: 1 | -1 = -1;
  protected squashed = 0;
  protected t = Math.random() * 2;
  abstract readonly stompable: boolean;

  protected touchPlayer(world: World): void {
    const p = world.player;
    if (p.state === 'dead' || this.squashed > 0) return;
    const hit = { x: this.x + 1, y: this.y + 1, w: this.w - 2, h: this.h - 1 };
    if (!overlaps(p, hit)) return;
    if (this.stompable && (world.cameFromAbove(this.y) || p.state === 'dash')) {
      this.squash(world);
      if (p.state !== 'dash') p.bounce(PHYS.stompBounce);
      p.refillDash();
      return;
    }
    world.killPlayer();
  }

  private squash(world: World): void {
    this.squashed = 0.4;
    world.sound('stomp');
    world.freeze(0.03);
    world.shake(1.5, 0.1);
    world.particles.emit(this.cx, this.y + 2, { count: 8, color: ['#ffffff', '#ffe08a'], speed: 50, life: 0.3, drag: 4 });
  }

  /** Returns true while the squash animation is playing. */
  protected tickSquash(dt: number): boolean {
    if (this.squashed <= 0) return false;
    this.squashed -= dt;
    if (this.squashed <= 0) this.removed = true;
    return true;
  }

  protected drawFrames(d: Draw, frames: Sprite[], time: number, squashedFrame: Sprite, ox = 0, oy = 0): void {
    if (this.squashed > 0) {
      d.alpha = Math.min(1, this.squashed * 4);
      d.sprite(squashedFrame, this.x + ox, this.y + this.h - squashedFrame.height);
      d.alpha = 1;
      return;
    }
    const f = frames[Math.floor(time * 6 + this.t) % frames.length];
    d.sprite(f, this.x + ox, this.y + oy, this.dir > 0);
  }
}

/** Waddles back and forth, turning at walls and ledges. */
export class Walker extends Critter {
  readonly stompable: boolean = true;
  protected speed = 22;

  constructor(x: number, y: number) {
    super(x + 1, y + 1, 10, 7);
    this.depth = 2;
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.tickSquash(dt)) return;
    this.vx = this.dir * this.speed;
    this.vy = Math.min(this.vy + PHYS.gravity * dt, PHYS.maxFall);
    const { hitWall, onGround } = moveWithTiles(this, world, dt);
    if (hitWall) this.dir = -this.dir as 1 | -1;
    else if (onGround) {
      // Turn around at ledges instead of walking off.
      const aheadX = this.dir > 0 ? this.x + this.w + 1 : this.x - 2;
      const ty = Math.floor((this.y + this.h + 1) / TILE);
      const tx = Math.floor(aheadX / TILE);
      if (!world.map.isSolid(tx, ty) && !world.map.oneWayAt(aheadX, 1, ty * TILE)) this.dir = -this.dir as 1 | -1;
    }
    if (this.y > world.room.rect.y + world.room.rect.h + 32) this.removed = true;
    this.touchPlayer(world);
  }

  draw(d: Draw, art: Art, time: number): void {
    this.drawFrames(d, art.walker, time, art.walkerFlat, -1, -3);
  }
}

/** Like a walker, but covered in spikes: never stomp it. */
export class Spiny extends Walker {
  override readonly stompable = false;
  protected override speed = 28;

  override draw(d: Draw, art: Art, time: number): void {
    this.drawFrames(d, art.spiny, time, art.walkerFlat, -1, -3);
  }
}

/** Hovers in a lazy figure-eight around its home. */
export class Flyer extends Critter {
  readonly stompable = true;
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(x: number, y: number) {
    super(x, y, 10, 8);
    this.homeX = x;
    this.homeY = y;
    this.depth = 2;
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.tickSquash(dt)) {
      this.y += 60 * dt;
      return;
    }
    const nx = this.homeX + Math.sin(this.t * 0.9) * 20;
    this.dir = nx > this.x ? 1 : -1;
    this.x = nx;
    this.y = this.homeY + Math.sin(this.t * 1.8) * 6;
    this.touchPlayer(world);
  }

  draw(d: Draw, art: Art, time: number): void {
    this.drawFrames(d, art.flyer, time * 2, art.flyer[0], -1, -2);
  }
}
