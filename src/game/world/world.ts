import type { Controls } from '../../engine/input';
import { clamp, lerp, overlaps, type Rect } from '../../engine/math';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import { TILE } from '../constants';
import type { Entity } from '../entities/entity';
import { Player, type PlayerHost } from '../entities/player';
import { spawnEntity } from '../entities/spawn';
import type { LevelDef } from '../levels/types';
import { LevelMap, type RoomInfo } from './levelMap';
import { Particles } from './particles';
import { isSpike, Tile } from './tiles';

export type ExitKind = 'normal' | 'secret';

export type WorldEvent =
  | { type: 'message'; text: string }
  | { type: 'dialogue'; id: string }
  | { type: 'complete'; exit: ExitKind }
  | { type: 'summit' }
  | { type: 'berry'; id: string };

export interface WorldOptions {
  switchOn: boolean;
  /** Starfruit ids collected in earlier runs (shown as ghosts). */
  savedBerries: ReadonlySet<string>;
  /** Dialogue flags already seen. */
  flags: Set<string>;
}

export interface Follower extends Entity {
  /** Called every frame while following; `tx`,`ty` is the target position. */
  follow(tx: number, ty: number, dt: number): void;
  /** Plays the pickup animation; the follower removes itself afterwards. */
  collect(): void;
  readonly followKind: 'starfruit' | 'key';
  readonly id: string;
}

interface Afterimage {
  x: number;
  y: number;
  facing: number;
  life: number;
}

interface CrumbleState {
  t: number;
  gone: boolean;
}

const TRANSITION_TIME = 0.4;
const DEATH_TIME = 0.9;
const RESPAWN_TIME = 0.4;
const TRAIL_LENGTH = 90;

/**
 * The simulation of one level attempt: player, tiles, entities, camera,
 * deaths and room transitions. Rendering and UI live in the LevelScene; the
 * world reports noteworthy things through {@link events} and {@link sounds}.
 */
export class World implements PlayerHost {
  readonly map: LevelMap;
  player: Player;
  entities: Entity[] = [];
  readonly particles = new Particles();
  readonly afterimages: Afterimage[] = [];
  readonly events: WorldEvent[] = [];
  readonly sounds: string[] = [];

  room: RoomInfo;
  respawn: { x: number; y: number };
  camX = 0;
  camY = 0;
  time = 0;
  deaths = 0;
  coins = 0;
  /** Starfruit collected during this attempt. */
  readonly newBerries = new Set<string>();
  readonly collectedCoins = new Set<string>();
  readonly followers: Follower[] = [];
  keyUsed = false;
  /** Set once the level is finished; stops hazards. */
  finished = false;
  /** True on frames where the player asked to talk (pressed up on the ground). */
  talkRequested = false;

  shakeTime = 0;
  shakeAmount = 0;
  private freezeTimer = 0;

  /** Death animation clock (seconds since death), or -1 when alive. */
  deathTimer = -1;
  /** Seconds since the last respawn, for the wipe-in. */
  respawnTimer = 1;
  private deathX = 0;
  private deathY = 0;

  private transition: { t: number; fromX: number; fromY: number; toX: number; toY: number } | null = null;
  /** Visual offset per bumped tile index. */
  readonly bumps = new Map<number, number>();
  readonly crumbles = new Map<number, CrumbleState>();
  /** Height of the rising fog in level pixels, or null. */
  fogY: number | null = null;
  private fogTimer = 0;
  private readonly trail: { x: number; y: number }[] = [];
  private groundedTime = 0;

  constructor(
    readonly def: LevelDef,
    readonly options: WorldOptions,
  ) {
    this.map = new LevelMap(def);
    this.map.switchOn = options.switchOn;
    const start = this.findStart();
    this.room = start.room;
    this.respawn = start.pos;
    this.player = Player.atFeet(start.pos.x, start.pos.y);
    this.spawnRoomEntities();
    this.resetFog();
    this.snapCamera();
  }

  private findStart(): { room: RoomInfo; pos: { x: number; y: number } } {
    for (const room of this.map.rooms) {
      const s = room.spawns.find((sp) => sp.kind === 'start');
      if (s) return { room, pos: { x: s.x + TILE / 2, y: s.y + TILE } };
    }
    throw new Error(`Level ${this.def.id} has no start marker 'P'`);
  }

  // ---------------------------------------------------------- PlayerHost

  sound(name: string): void {
    this.sounds.push(name);
  }

  shake(amount: number, time: number): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, time);
  }

  freeze(time: number): void {
    this.freezeTimer = Math.max(this.freezeTimer, time);
  }

  dust(x: number, y: number, dir = 0): void {
    this.particles.emit(x, y - 1, {
      count: 5,
      color: ['#ffffff', '#d8d8e8'],
      speed: 30,
      angle: dir === 0 ? -Math.PI / 2 : dir > 0 ? 0 : Math.PI,
      spread: dir === 0 ? Math.PI : Math.PI / 2,
      life: 0.35,
      drag: 4,
    });
  }

  headBump(tx: number, ty: number): void {
    const tile = this.map.get(tx, ty);
    const idx = this.map.index(tx, ty);
    if (tile === Tile.Prize) {
      this.map.set(tx, ty, Tile.PrizeUsed);
      this.bumps.set(idx, 0.2);
      this.addCoins(1);
      this.entities.push(spawnEntity({ kind: 'coin', x: tx * TILE, y: ty * TILE - TILE, order: 0, id: `pop:${idx}` }, this, { popping: true })!);
      this.sound('bump');
      this.sound('coin');
    } else if (tile === Tile.Message) {
      this.bumps.set(idx, 0.2);
      this.sound('bump');
      const room = this.map.roomAt(tx * TILE + 1, ty * TILE + 1);
      const text = room?.messageAt.get(idx);
      if (text) this.events.push({ type: 'message', text });
    } else if (this.player.vy < -60) {
      this.sound('bump');
    }
  }

  // ---------------------------------------------------------- gameplay API

  addCoins(n: number): void {
    this.coins += n;
  }

  killPlayer(): void {
    if (this.player.state === 'dead' || this.finished) return;
    this.player.die();
    this.deaths++;
    this.deathTimer = 0;
    this.deathX = this.player.cx;
    this.deathY = this.player.cy;
    this.particles.emit(this.deathX, this.deathY, {
      count: 24,
      color: ['#ffd23f', '#ff7b54', '#ffffff'],
      speed: 120,
      life: 0.6,
      size: 2,
      drag: 3,
    });
    this.shake(4, 0.3);
    this.freeze(0.08);
    this.sound('death');
    // Carried items go home.
    for (const f of this.followers) f.removed = true;
    this.followers.length = 0;
  }

  addFollower(f: Follower): void {
    if (!this.followers.includes(f)) this.followers.push(f);
  }

  removeFollower(f: Follower): void {
    const i = this.followers.indexOf(f);
    if (i >= 0) this.followers.splice(i, 1);
  }

  hasKey(): boolean {
    return this.followers.some((f) => f.followKind === 'key');
  }

  takeKey(): Follower | undefined {
    const key = this.followers.find((f) => f.followKind === 'key');
    if (key) this.removeFollower(key);
    return key;
  }

  pressSwitch(): void {
    this.map.switchOn = true;
    this.shake(5, 0.6);
    this.sound('switch');
  }

  complete(exit: ExitKind): void {
    if (this.finished) return;
    this.finished = true;
    // Anything still carried counts if the level is finished.
    for (const f of [...this.followers]) {
      if (f.followKind === 'starfruit') this.collectBerry(f);
    }
    this.events.push({ type: 'complete', exit });
  }

  collectBerry(f: Follower): void {
    this.removeFollower(f);
    this.newBerries.add(f.id);
    this.events.push({ type: 'berry', id: f.id });
    f.collect();
  }

  hasFlag(flag: string): boolean {
    return this.options.flags.has(flag);
  }

  setFlag(flag: string): void {
    this.options.flags.add(flag);
  }

  get transitioning(): boolean {
    return this.transition !== null;
  }

  get isDead(): boolean {
    return this.deathTimer >= 0;
  }

  // ---------------------------------------------------------------- update

  update(dt: number, input: Controls): void {
    this.time += dt;
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.shakeTime === 0) this.shakeAmount = 0;
    this.respawnTimer += dt;

    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      return;
    }

    if (this.transition) {
      this.updateTransition(dt);
      return;
    }

    if (this.deathTimer >= 0) {
      this.deathTimer += dt;
      this.particles.update(dt);
      if (this.deathTimer >= DEATH_TIME) this.respawnPlayer();
      return;
    }

    this.talkRequested = input.pressed('up') && this.player.onGround;
    this.player.update(this, input, dt);
    if (this.player.wantsAfterimage) {
      this.afterimages.push({ x: this.player.x, y: this.player.y, facing: this.player.facing, life: 0.25 });
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    this.checkRoomBounds();
    if (this.transition) return;
    if (!this.finished) this.checkHazards();
    this.updateCrumbles(dt);

    for (const e of this.entities) if (!e.removed) e.update(this, dt);
    this.entities = this.entities.filter((e) => !e.removed);

    this.updateFollowers(dt);
    this.updateFog(dt);
    this.particles.update(dt);
    for (const [idx, t] of this.bumps) {
      if (t - dt <= 0) this.bumps.delete(idx);
      else this.bumps.set(idx, t - dt);
    }
    this.updateCamera(dt);
  }

  private checkRoomBounds(): void {
    const p = this.player;
    const r = this.room.rect;
    const outside = p.cx < r.x || p.cx >= r.x + r.w || p.cy < r.y || p.y >= r.y + r.h;
    if (!outside) return;
    const next = this.map.roomAt(p.cx, p.cy) ?? (p.y >= r.y + r.h ? this.map.roomAt(p.cx, p.y + p.h) : undefined);
    if (next && next !== this.room) {
      this.startTransition(next);
      return;
    }
    if (p.y >= r.y + r.h + 4 && !next) this.killPlayer();
  }

  private checkHazards(): void {
    const p = this.player;
    if (p.state === 'dead') return;
    const x0 = Math.floor(p.x / TILE);
    const x1 = Math.floor((p.x + p.w - 1) / TILE);
    const y0 = Math.floor(p.y / TILE);
    const y1 = Math.floor((p.y + p.h - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.map.get(tx, ty);
        if (!isSpike(t)) continue;
        const hit = spikeHitbox(t, tx * TILE, ty * TILE);
        if (!overlaps(p, hit)) continue;
        const deadly =
          (t === Tile.SpikeUp && p.vy >= 0) ||
          (t === Tile.SpikeDown && p.vy <= 0) ||
          (t === Tile.SpikeLeft && p.vx >= 0) ||
          (t === Tile.SpikeRight && p.vx <= 0);
        if (deadly) {
          this.killPlayer();
          return;
        }
      }
    }
    if (this.fogY !== null && p.bottom > this.fogY + 6) this.killPlayer();
  }

  private updateCrumbles(dt: number): void {
    const p = this.player;
    // Standing on (or climbing) crumble blocks starts them shaking.
    const touch = (tx: number, ty: number) => {
      if (this.map.get(tx, ty) !== Tile.Crumble) return;
      const idx = this.map.index(tx, ty);
      if (!this.crumbles.has(idx)) {
        this.crumbles.set(idx, { t: 0.45, gone: false });
        this.sound('crumble');
      }
    };
    if (p.onGround) {
      const ty = Math.floor(p.bottom / TILE);
      touch(Math.floor(p.x / TILE), ty);
      touch(Math.floor((p.x + p.w - 1) / TILE), ty);
    }
    if (p.state === 'climb') {
      const tx = Math.floor((p.facing > 0 ? p.x + p.w : p.x - 1) / TILE);
      touch(tx, Math.floor(p.y / TILE));
      touch(tx, Math.floor((p.y + p.h - 1) / TILE));
    }
    for (const [idx, c] of this.crumbles) {
      c.t -= dt;
      if (c.t > 0) continue;
      const tx = idx % this.map.width;
      const ty = Math.floor(idx / this.map.width);
      if (!c.gone) {
        c.gone = true;
        c.t = 2.2;
        this.map.set(tx, ty, Tile.Empty);
        this.particles.emit(tx * TILE + 4, ty * TILE + 4, { count: 6, color: ['#8a6f4e', '#b89a6e'], speed: 30, gravity: 300, life: 0.5 });
      } else if (!overlaps(p, { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE })) {
        this.map.set(tx, ty, Tile.Crumble);
        this.crumbles.delete(idx);
      }
    }
  }

  private updateFollowers(dt: number): void {
    const p = this.player;
    this.trail.unshift({ x: p.cx, y: p.y + 2 });
    if (this.trail.length > TRAIL_LENGTH) this.trail.length = TRAIL_LENGTH;
    this.followers.forEach((f, i) => {
      const pt = this.trail[Math.min(this.trail.length - 1, (i + 1) * 12)];
      f.follow(pt.x, pt.y, dt);
    });

    // Starfruit is only safe once you've stood on solid ground for a moment.
    const safe = p.onGround && p.state !== 'dead' && this.fogY === null;
    this.groundedTime = safe ? this.groundedTime + dt : 0;
    if (this.groundedTime > 0.15) {
      const berry = this.followers.find((f) => f.followKind === 'starfruit');
      if (berry) {
        this.collectBerry(berry);
        this.groundedTime = 0;
      }
    }
  }

  private resetFog(): void {
    const fog = this.room.def.fog;
    this.fogY = fog ? this.room.rect.y + this.room.rect.h + 24 : null;
    this.fogTimer = 0;
  }

  private updateFog(dt: number): void {
    const fog = this.room.def.fog;
    if (!fog || this.fogY === null || this.finished) return;
    this.fogTimer += dt;
    if (this.fogTimer < (fog.delay ?? 1)) return;
    this.fogY = Math.max(this.room.rect.y - 16, this.fogY - fog.speed * dt);
  }

  // ------------------------------------------------------- rooms & camera

  private startTransition(next: RoomInfo): void {
    const fromX = this.camX;
    const fromY = this.camY;
    const goingUp = this.player.cy < this.room.rect.y;
    this.room = next;
    const target = this.cameraTarget();
    this.transition = { t: 0, fromX, fromY, toX: target.x, toY: target.y };
    // Help the player clear the bottom edge of the room above.
    if (goingUp && this.player.state !== 'climb') this.player.vy = Math.min(this.player.vy, -200);
    this.respawn = this.nearestRespawn(next);
    for (const e of this.entities) if (!e.persistent) e.removed = true;
    this.entities = this.entities.filter((e) => !e.removed);
    this.afterimages.length = 0;
    this.crumbles.clear();
    this.map.restoreCrumbles(next);
    this.spawnRoomEntities();
    this.resetFog();
  }

  private updateTransition(dt: number): void {
    const tr = this.transition!;
    tr.t += dt / TRANSITION_TIME;
    const k = 1 - Math.pow(1 - Math.min(1, tr.t), 3);
    this.camX = lerp(tr.fromX, tr.toX, k);
    this.camY = lerp(tr.fromY, tr.toY, k);
    if (tr.t >= 1) this.transition = null;
  }

  private nearestRespawn(room: RoomInfo): { x: number; y: number } {
    const p = this.player;
    let best = room.respawns[0] ?? { x: p.cx, y: p.bottom };
    let bestD = Infinity;
    for (const r of room.respawns) {
      const d = Math.hypot(r.x - p.cx, r.y - p.bottom);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  private respawnPlayer(): void {
    this.deathTimer = -1;
    this.respawnTimer = 0;
    this.player = Player.atFeet(this.respawn.x, this.respawn.y);
    this.player.facing = this.respawn.x < this.room.rect.x + this.room.rect.w / 2 ? 1 : -1;
    for (const e of this.entities) e.removed = true;
    this.entities = [];
    this.crumbles.clear();
    this.map.restoreCrumbles(this.room);
    this.spawnRoomEntities();
    this.resetFog();
    this.trail.length = 0;
    this.sound('respawn');
    this.particles.emit(this.player.cx, this.player.cy, { count: 12, color: ['#ffd23f', '#ffffff'], speed: 60, life: 0.4, drag: 4 });
  }

  private spawnRoomEntities(): void {
    for (const s of this.room.spawns) {
      const e = spawnEntity(s, this);
      if (e) this.entities.push(e);
    }
  }

  private cameraTarget(): { x: number; y: number } {
    const r = this.room.rect;
    const p = this.player;
    const x = r.w <= VIEW_W ? r.x + (r.w - VIEW_W) / 2 : clamp(p.cx - VIEW_W / 2, r.x, r.x + r.w - VIEW_W);
    const y = r.h <= VIEW_H ? r.y + (r.h - VIEW_H) / 2 : clamp(p.cy - VIEW_H / 2 - 10, r.y, r.y + r.h - VIEW_H);
    return { x, y };
  }

  snapCamera(): void {
    const t = this.cameraTarget();
    this.camX = t.x;
    this.camY = t.y;
  }

  private updateCamera(dt: number): void {
    if (this.player.state === 'dead') return;
    const t = this.cameraTarget();
    const k = 1 - Math.pow(0.0001, dt);
    this.camX = lerp(this.camX, t.x, k);
    this.camY = lerp(this.camY, t.y, k);
  }

  /** Death animation progress for the renderer: position and time. */
  get deathInfo(): { x: number; y: number; t: number } | null {
    return this.deathTimer >= 0 ? { x: this.deathX, y: this.deathY, t: this.deathTimer } : null;
  }

  static readonly DEATH_TIME = DEATH_TIME;
  static readonly RESPAWN_TIME = RESPAWN_TIME;

  /** Player rect used for stomp/contact checks, slightly forgiving. */
  playerHitbox(): Rect {
    const p = this.player;
    return { x: p.x, y: p.y, w: p.w, h: p.h };
  }

  /** Feet of the player were above `top` at the start of this frame. */
  cameFromAbove(top: number): boolean {
    return this.player.prevBottom <= top + 3 && this.player.vy >= 0;
  }
}

/** The deadly part of a spike tile: a little smaller than the tile. */
export function spikeHitbox(t: number, x: number, y: number): Rect {
  switch (t) {
    case Tile.SpikeUp:
      return { x: x + 1, y: y + 4, w: 6, h: 4 };
    case Tile.SpikeDown:
      return { x: x + 1, y, w: 6, h: 4 };
    case Tile.SpikeLeft:
      return { x: x + 4, y: y + 1, w: 4, h: 6 };
    default:
      return { x, y: y + 1, w: 4, h: 6 };
  }
}
