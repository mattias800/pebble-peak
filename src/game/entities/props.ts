import type { Draw } from '../../engine/draw';
import { overlaps } from '../../engine/math';
import type { Art } from '../art/art';
import { PHYS, TILE } from '../constants';
import type { NpcDef } from '../levels/types';
import type { World } from '../world/world';
import { Entity } from './entity';
import { Key } from './pickups';

/** Bouncy spring: launches the player and refills the dash. */
export class Spring extends Entity {
  private pressed = 0;

  constructor(x: number, y: number) {
    super(x, y + 4, TILE, 4);
  }

  override update(world: World, dt: number): void {
    this.pressed = Math.max(0, this.pressed - dt);
    const p = world.player;
    if (p.state === 'dead' || p.vy < 0 || !overlaps(this, p)) return;
    p.y = this.y - p.h;
    p.bounce(PHYS.springSpeed, 'auto');
    p.refillDash();
    this.pressed = 0.15;
    world.sound('spring');
    world.particles.emit(this.cx, this.y, { count: 6, color: '#ffffff', speed: 40, angle: -Math.PI / 2, spread: 1.4, life: 0.3 });
  }

  draw(d: Draw, art: Art): void {
    d.sprite(this.pressed > 0 ? art.springPressed : art.spring, this.x, this.y - 4);
  }
}

const GOAL_W = 32;
const GOAL_H = 64;

/**
 * The goal gate. Run through it to clear the level; touch the moving tape
 * on the way for bonus coins (more the higher it is).
 */
export class GoalGate extends Entity {
  private t = 0;
  private hitTape = false;
  private done = false;

  constructor(x: number, y: number) {
    // Spawn marker is the bottom-left tile of the gate.
    super(x, y + TILE - GOAL_H, GOAL_W, GOAL_H);
    this.depth = -1;
  }

  get tapeY(): number {
    if (this.hitTape) return -100;
    const k = (Math.sin(this.t * 1.6) + 1) / 2;
    return this.y + 8 + k * (GOAL_H - 20);
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    if (this.done) return;
    const p = world.player;
    if (p.state === 'dead') return;
    const tape = { x: this.x + 4, y: this.tapeY, w: GOAL_W - 8, h: 3 };
    if (!this.hitTape && overlaps(p, tape)) {
      this.hitTape = true;
      const height = 1 - (tape.y - this.y - 8) / (GOAL_H - 20);
      const bonus = 1 + Math.round(height * 9);
      world.addCoins(bonus);
      world.sound('coin');
      world.particles.emit(p.cx, tape.y, { count: 16, color: ['#ffd23f', '#ff7b54', '#ffffff'], speed: 80, life: 0.6, drag: 2 });
    }
    if (p.cx > this.x + GOAL_W / 2 && p.y + p.h > this.y && p.y < this.y + GOAL_H) {
      this.done = true;
      world.complete('normal');
    }
  }

  draw(d: Draw, _art: Art, time: number): void {
    const postColor = '#f4e9d0';
    const stripe = '#d0603d';
    for (const px of [this.x, this.x + GOAL_W - 4]) {
      d.rect(px, this.y, 4, GOAL_H, postColor);
      for (let sy = this.y + 2; sy < this.y + GOAL_H; sy += 8) d.rect(px, sy, 4, 3, stripe);
      d.circle(px + 2, this.y - 1, 3, '#ffd23f');
    }
    if (!this.hitTape) {
      const ty = this.tapeY;
      d.rect(this.x + 4, ty, GOAL_W - 8, 3, '#ffd23f');
      d.rect(this.x + 4, ty + 1, GOAL_W - 8, 1, '#ff9f1c');
      if (Math.sin(time * 10) > 0) d.rect(this.x + 6 + ((time * 40) % (GOAL_W - 12)), ty, 2, 1, '#ffffff');
    }
  }
}

/** Keyhole door: bring the key here to take the secret exit. */
export class Keyhole extends Entity {
  private opening = -1;

  constructor(x: number, y: number) {
    super(x, y - TILE, 2 * TILE, 2 * TILE);
    this.depth = -1;
  }

  override update(world: World, dt: number): void {
    if (this.opening >= 0) {
      this.opening += dt;
      if (this.opening > 0.8 && this.opening - dt <= 0.8) {
        world.sound('unlock');
        world.shake(3, 0.4);
        world.particles.emit(this.cx, this.cy, { count: 30, color: ['#ffd23f', '#ffffff', '#ff7b54'], speed: 100, life: 0.8, drag: 2 });
      }
      if (this.opening > 1.3) world.complete('secret');
      return;
    }
    const p = world.player;
    if (p.state === 'dead' || !world.hasKey()) return;
    if (overlaps({ x: this.x - 4, y: this.y, w: this.w + 8, h: this.h }, p)) {
      const key = world.takeKey();
      if (key instanceof Key) {
        key.flyTo(this.x + 4, this.y + 4);
        world.entities.push(key);
      }
      world.keyUsed = true;
      this.opening = 0;
      p.state = 'frozen';
    }
  }

  draw(d: Draw, art: Art, time: number): void {
    d.sprite(art.keyhole, this.x, this.y);
    if (this.opening > 0.8) {
      d.alpha = Math.min(1, (this.opening - 0.8) * 3);
      d.circle(this.cx, this.cy, 4 + (this.opening - 0.8) * 60, '#fff8d8');
      d.alpha = 1;
    } else if (Math.sin(time * 3) > 0.8) {
      d.rect(this.x + 7, this.y + 3, 1, 1, '#ffffff');
    }
  }
}

/** The big switch in the hidden grotto. Stomp it to make dotted blocks solid. */
export class BigSwitch extends Entity {
  private pressedT = -1;

  constructor(x: number, y: number) {
    super(x, y + 2, 2 * TILE, TILE - 2);
  }

  override update(world: World, dt: number): void {
    if (this.pressedT >= 0) {
      this.pressedT += dt;
      if (this.pressedT > 1.2 && this.pressedT - dt <= 1.2) {
        world.events.push({ type: 'dialogue', id: 'switchPressed' });
      }
      if (this.pressedT > 1.4) world.complete('normal');
      return;
    }
    const p = world.player;
    if (p.state === 'dead') return;
    if (overlaps(p, { x: this.x, y: this.y - 1, w: this.w, h: 3 }) && world.cameFromAbove(this.y)) {
      this.pressedT = 0;
      p.bounce(PHYS.stompBounce * 0.7, 'none');
      world.pressSwitch();
      world.particles.emit(this.cx, this.y, { count: 24, color: ['#5ad1e8', '#ffffff', '#2e86de'], speed: 90, life: 0.7, drag: 2 });
    }
  }

  draw(d: Draw, art: Art): void {
    const pressed = this.pressedT >= 0;
    const s = pressed ? art.switchDown : art.switchUp;
    d.sprite(s, this.x, this.y + this.h - s.height);
  }
}

/** A friendly character. Walk up and press up to talk. */
export class Npc extends Entity {
  private t = Math.random() * 3;
  near = false;

  constructor(
    x: number,
    y: number,
    readonly npc: NpcDef,
  ) {
    super(x - 2, y - 4, 12, 12);
  }

  override update(world: World, dt: number): void {
    this.t += dt;
    const p = world.player;
    const dist = Math.abs(p.cx - this.cx) + Math.abs(p.cy - this.cy) * 0.5;
    this.near = dist < 20 && p.onGround;
    const flag = `talked:${this.npc.dialogue}`;
    const auto = this.npc.auto && !world.hasFlag(flag) && dist < 40 && p.onGround;
    if (auto || (this.near && world.talkRequested)) {
      world.setFlag(flag);
      world.events.push({ type: 'dialogue', id: this.npc.dialogue });
    }
  }

  draw(d: Draw, art: Art, time: number): void {
    const frames = art.npc[this.npc.character];
    const f = frames[Math.floor(time * 2 + this.t) % frames.length];
    d.sprite(f, this.cx - f.width / 2, this.y + this.h - f.height);
    if (this.near) {
      const bob = Math.round(Math.sin(time * 6));
      d.sprite(art.talkPrompt, this.cx - 3, this.y - 10 + bob);
    }
  }
}

/** Invisible column: crossing it plays a story dialogue once. */
export class StoryTrigger extends Entity {
  constructor(
    x: number,
    readonly dialogue: string,
    top: number,
    height: number,
  ) {
    super(x, top, TILE, height);
  }

  override update(world: World): void {
    const flag = `seen:${this.dialogue}`;
    if (world.hasFlag(flag)) {
      this.removed = true;
      return;
    }
    const p = world.player;
    if (p.state !== 'dead' && overlaps(this, p) && (p.onGround || p.state === 'climb')) {
      world.setFlag(flag);
      world.events.push({ type: 'dialogue', id: this.dialogue });
      this.removed = true;
    }
  }

  draw(): void {}
}

/** The flag at the very top of the mountain. */
export class SummitFlag extends Entity {
  private reached = false;

  constructor(x: number, y: number) {
    super(x, y - 2 * TILE, TILE, 3 * TILE);
    this.depth = -1;
  }

  override update(world: World): void {
    if (this.reached) return;
    const p = world.player;
    if (p.state !== 'dead' && p.onGround && overlaps({ x: this.x - 12, y: this.y, w: this.w + 24, h: this.h }, p)) {
      this.reached = true;
      world.finished = true;
      world.events.push({ type: 'summit' });
    }
  }

  draw(d: Draw, art: Art, time: number): void {
    d.rect(this.x + 3, this.y, 2, this.h, '#d9d2c3');
    const f = art.flag[Math.floor(time * 4) % art.flag.length];
    d.sprite(f, this.x + 5, this.y);
  }
}
