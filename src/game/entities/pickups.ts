import type { Draw } from '../../engine/draw';
import { lerp, overlaps } from '../../engine/math';
import type { Art } from '../art/art';
import { TILE } from '../constants';
import type { Follower, World } from '../world/world';
import { Entity } from './entity';

/** A spinning coin. `popping` coins fly out of prize blocks and vanish. */
export class Coin extends Entity {
  private t = 0;

  constructor(
    x: number,
    y: number,
    readonly id: string,
    private readonly popping = false,
  ) {
    super(x + 1, y + 1, 6, 6);
    this.depth = 1;
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.popping) {
      this.y -= (60 - this.t * 300) * dt;
      if (this.t > 0.4) {
        this.removed = true;
        world.particles.emit(this.cx, this.cy, { count: 5, color: '#fff3a0', speed: 30, life: 0.3 });
      }
      return;
    }
    if (overlaps(this, world.player) && world.player.state !== 'dead') {
      this.removed = true;
      world.collectedCoins.add(this.id);
      world.addCoins(1);
      world.sound('coin');
      world.particles.emit(this.cx, this.cy, { count: 6, color: ['#fff3a0', '#ffd23f'], speed: 40, life: 0.35, drag: 3 });
    }
  }

  draw(d: Draw, art: Art, time: number): void {
    const frame = art.coin[Math.floor((time * 8 + this.x * 0.05) % art.coin.length)];
    d.sprite(frame, this.x - 1, this.y - 1);
  }
}

type FruitState = 'idle' | 'following' | 'collected';

/**
 * Starfruit: the optional collectible. Touching it makes it follow you; it
 * only counts once you land safely on the ground with it.
 */
export class Starfruit extends Entity implements Follower {
  readonly followKind = 'starfruit';
  private state: FruitState = 'idle';
  private readonly homeX: number;
  private readonly homeY: number;
  private t = Math.random() * 3;
  private collectT = 0;

  constructor(
    x: number,
    y: number,
    readonly id: string,
    /** Already collected in a previous run: drawn as a ghost. */
    readonly ghost: boolean,
  ) {
    super(x, y, 8, 8);
    this.homeX = x;
    this.homeY = y;
    this.depth = 5;
  }

  override get persistent(): boolean {
    return this.state !== 'idle';
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.state === 'collected') {
      this.collectT += dt;
      this.y -= 20 * dt;
      if (this.collectT > 0.8) this.removed = true;
      return;
    }
    if (this.state === 'idle') {
      this.y = this.homeY + Math.sin(this.t * 3) * 1.5;
      const p = world.player;
      if (p.state !== 'dead' && overlaps({ x: this.x - 2, y: this.y - 2, w: 12, h: 12 }, p)) {
        this.state = 'following';
        world.addFollower(this);
        world.sound('berry');
      }
    }
  }

  follow(tx: number, ty: number, dt: number): void {
    const k = 1 - Math.pow(0.0005, dt);
    this.x = lerp(this.x, tx - 4, k);
    this.y = lerp(this.y, ty - 10, k);
  }

  collect(): void {
    this.state = 'collected';
    this.collectT = 0;
  }

  get isCollected(): boolean {
    return this.state === 'collected';
  }

  draw(d: Draw, art: Art, time: number): void {
    if (this.state === 'collected') {
      const k = this.collectT / 0.8;
      d.alpha = 1 - k;
      d.ring(this.cx, this.cy, 4 + k * 16, '#fff3a0');
      d.alpha = 1;
      if (k < 0.5) d.sprite(art.starfruit, this.x, this.y);
      return;
    }
    const wobble = Math.sin(time * 6) > 0.95 ? 1 : 0;
    d.sprite(this.ghost ? art.starfruitGhost : art.starfruit, this.x, this.y - wobble);
    if (this.state === 'idle' && Math.sin(time * 2 + this.homeX) > 0.9) {
      d.rect(this.x + 6, this.y + 1, 1, 1, '#ffffff');
    }
  }

  /** Where the fruit lives, for re-spawning. */
  get home(): { x: number; y: number } {
    return { x: this.homeX, y: this.homeY };
  }
}

/** The key that opens a keyhole: the secret exit. */
export class Key extends Entity implements Follower {
  readonly followKind = 'key';
  private following = false;
  private t = 0;
  private flyTarget: { x: number; y: number } | null = null;

  constructor(
    x: number,
    y: number,
    readonly id: string,
  ) {
    super(x, y, 8, 8);
    this.depth = 5;
  }

  override get persistent(): boolean {
    return this.following;
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.flyTarget) {
      this.x = lerp(this.x, this.flyTarget.x, 1 - Math.pow(0.001, dt));
      this.y = lerp(this.y, this.flyTarget.y, 1 - Math.pow(0.001, dt));
      return;
    }
    if (!this.following) {
      const p = world.player;
      if (p.state !== 'dead' && overlaps({ x: this.x - 2, y: this.y - 2, w: 12, h: 12 }, p)) {
        this.following = true;
        world.addFollower(this);
        world.sound('key');
      }
    }
  }

  follow(tx: number, ty: number, dt: number): void {
    const k = 1 - Math.pow(0.0005, dt);
    this.x = lerp(this.x, tx - 4, k);
    this.y = lerp(this.y, ty - 12, k);
  }

  /** Fly into the keyhole. */
  flyTo(x: number, y: number): void {
    this.flyTarget = { x, y };
  }

  collect(): void {
    this.removed = true;
  }

  draw(d: Draw, art: Art): void {
    const bob = this.following || this.flyTarget ? 0 : Math.round(Math.sin(this.t * 3));
    d.sprite(art.key, this.x, this.y + bob);
  }
}

/** Restores the dash; regrows after a few seconds. */
export class DashCrystal extends Entity {
  private respawn = 0;
  private t = Math.random() * 3;

  constructor(x: number, y: number) {
    super(x, y, TILE, TILE);
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.respawn > 0) {
      this.respawn -= dt;
      if (this.respawn <= 0) world.particles.emit(this.cx, this.cy, { count: 6, color: '#9ff3ff', speed: 25, life: 0.3 });
      return;
    }
    const p = world.player;
    if (p.state === 'dead' || !overlaps({ x: this.x - 1, y: this.y - 1, w: 10, h: 10 }, p)) return;
    if (p.dashes < p.maxDashes || p.isTired) {
      p.refillDash();
      this.respawn = 2.5;
      world.sound('crystal');
      world.freeze(0.04);
      world.particles.emit(this.cx, this.cy, { count: 12, color: ['#9ff3ff', '#ffffff', '#5ad1e8'], speed: 70, life: 0.4, drag: 3 });
    }
  }

  draw(d: Draw, art: Art): void {
    if (this.respawn > 0) {
      d.sprite(art.crystalOutline, this.x, this.y);
      return;
    }
    d.sprite(art.crystal, this.x, this.y + Math.round(Math.sin(this.t * 2.5)));
  }
}
