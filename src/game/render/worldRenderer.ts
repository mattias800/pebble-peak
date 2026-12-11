import type { Draw } from '../../engine/draw';
import { rng } from '../../engine/math';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import type { Art, Sprite } from '../art/art';
import { drawBackground, drawDynamicTiles, renderRoomTiles, THEMES, type Theme } from '../art/themes';
import { PHYS } from '../constants';
import type { Player } from '../entities/player';
import type { RoomInfo } from '../world/levelMap';
import type { World } from '../world/world';
import { FlickSprite, Scarf } from './companions';

const SCARF_READY = ['#ffcf3f', '#e8a317'] as const;
const SCARF_USED = ['#5b7bd5', '#3c56a6'] as const;

interface Mote {
  x: number;
  y: number;
  speed: number;
  phase: number;
  size: number;
}

/** Draws a {@link World}: background, tiles, entities, player, effects. */
export class WorldRenderer {
  readonly theme: Theme;
  private readonly roomCanvases = new Map<number, HTMLCanvasElement>();
  readonly scarf = new Scarf();
  readonly flick = new FlickSprite();
  private readonly motes: Mote[] = [];
  private readonly seed: number;

  constructor(
    private readonly world: World,
    private readonly art: Art,
  ) {
    this.theme = THEMES[world.def.theme];
    this.seed = world.def.id.length * 977;
    const r = rng(this.seed);
    for (let i = 0; i < 40; i++) {
      this.motes.push({ x: r() * VIEW_W, y: r() * VIEW_H, speed: 8 + r() * 18, phase: r() * 10, size: r() > 0.8 ? 2 : 1 });
    }
  }

  /** Visual-only updates (scarf, Flick, ambient motes). */
  update(dt: number, time: number): void {
    const p = this.world.player;
    const neckX = p.cx - p.facing * 1;
    const neckY = p.bottom - 6;
    if (p.state !== 'dead') this.scarf.update(neckX, neckY, p.facing, p.vx, p.vy, dt, time);
    else this.scarf.reset(p.cx, p.cy);
    this.flick.update(p.cx - p.facing * 9, p.y - 5, dt);
    for (const m of this.motes) {
      m.phase += dt;
      if (this.theme.ambient === 'snow') {
        m.y += m.speed * dt;
        m.x += Math.sin(m.phase) * 6 * dt - 6 * dt;
      } else if (this.theme.ambient === 'sparkle') {
        m.y -= m.speed * 0.3 * dt;
      } else {
        m.x += m.speed * 0.4 * dt;
        m.y += Math.sin(m.phase * 0.8) * 4 * dt;
      }
      m.x = ((m.x % VIEW_W) + VIEW_W) % VIEW_W;
      m.y = ((m.y % VIEW_H) + VIEW_H) % VIEW_H;
    }
  }

  invalidate(): void {
    this.roomCanvases.clear();
  }

  private roomCanvas(room: RoomInfo): HTMLCanvasElement {
    let c = this.roomCanvases.get(room.index);
    if (!c) {
      c = renderRoomTiles(this.world.map, room, this.theme);
      this.roomCanvases.set(room.index, c);
    }
    return c;
  }

  draw(d: Draw, time: number, opts: { talking?: 'flick' | null } = {}): void {
    const w = this.world;
    const shakeX = w.shakeTime > 0 ? (Math.random() - 0.5) * 2 * w.shakeAmount : 0;
    const shakeY = w.shakeTime > 0 ? (Math.random() - 0.5) * 2 * w.shakeAmount : 0;
    const camX = Math.round(w.camX + shakeX);
    const camY = Math.round(w.camY + shakeY);

    drawBackground(d, this.theme, camX, camY, time, this.seed);

    d.save();
    d.translate(-camX, -camY);

    const view = { x: camX, y: camY, w: VIEW_W, h: VIEW_H };
    for (const room of w.map.rooms) {
      const r = room.rect;
      if (r.x > view.x + view.w || r.x + r.w < view.x || r.y > view.y + view.h || r.y + r.h < view.y) continue;
      d.ctx.drawImage(this.roomCanvas(room), r.x, r.y);
      drawDynamicTiles(d, w.map, room, this.theme, time, w.bumps, w.crumbles);
    }

    const sorted = [...w.entities].sort((a, b) => a.depth - b.depth);
    for (const e of sorted) if (e.depth < 5) e.draw(d, this.art, time);

    for (const a of w.afterimages) {
      d.alpha = (a.life / 0.25) * 0.6;
      d.sprite(this.art.playerGhost, a.x - 1, a.y - 2, a.facing < 0);
    }
    d.alpha = 1;

    this.drawPlayer(d, w.player, time);
    if (w.player.state !== 'dead') this.flick.draw(d, time, opts.talking === 'flick');

    for (const e of sorted) if (e.depth >= 5) e.draw(d, this.art, time);

    for (const p of w.particles.list) {
      d.alpha = Math.min(1, (p.life / p.maxLife) * 1.5);
      d.rect(Math.round(p.x), Math.round(p.y), p.size, p.size, p.color);
    }
    d.alpha = 1;

    if (w.fogY !== null) this.drawFog(d, w.fogY, camX, time);
    d.restore();

    this.drawMotes(d);
  }

  private drawPlayer(d: Draw, p: Player, time: number): void {
    if (p.state === 'dead') return;
    const frames = this.art.player;
    let frame: Sprite = frames.idle;
    if (p.state === 'climb') {
      const moving = Math.abs(p.vy) > 1;
      const tiredFlash = p.isTired && Math.floor(time * 10) % 2 === 0;
      const set = tiredFlash ? frames.climbTired : frames.climb;
      frame = set[moving ? Math.floor(p.anim * 8) % 2 : 0];
    } else if (p.state === 'dash') {
      frame = frames.dash;
    } else if (!p.onGround) {
      frame = p.wallSliding ? frames.climb[0] : p.vy < 0 ? frames.jump : frames.fall;
    } else if (Math.abs(p.vx) > 10) {
      const rate = p.sprinting ? 16 : 11;
      frame = frames.run[Math.floor(p.anim * rate) % frames.run.length];
    }

    const scarf = p.refillFlash > 0 ? (['#ffffff', '#ffffff'] as const) : p.canDash ? SCARF_READY : SCARF_USED;
    this.scarf.draw(d, scarf[0], scarf[1]);

    // Draw with squash & stretch around the feet.
    const ctx = d.ctx;
    ctx.save();
    ctx.translate(Math.round(p.cx), Math.round(p.bottom));
    ctx.scale(p.facing * p.scaleX, p.scaleY);
    ctx.drawImage(frame, -frame.width / 2, -frame.height);
    ctx.restore();

    // Scarf knot at the neck.
    const knotX = Math.round(p.cx) - (p.facing > 0 ? 3 : 2);
    d.rect(knotX, Math.round(p.bottom) - 6, 5, 1, scarf[0]);
    if (p.state === 'climb' && p.stamina < PHYS.climbMaxStamina * 0.35) {
      d.rect(Math.round(p.cx) - 4, Math.round(p.y) - 4, Math.round((p.stamina / PHYS.climbMaxStamina) * 8), 1, '#ff5a5a');
    }
  }

  private drawFog(d: Draw, fogY: number, camX: number, time: number): void {
    const x0 = camX - 8;
    for (let layer = 0; layer < 3; layer++) {
      const color = ['#6b4a8a', '#4a3366', '#2e2046'][layer];
      d.alpha = [0.5, 0.75, 1][layer];
      const pts: [number, number][] = [[x0, fogY + 400]];
      for (let x = 0; x <= VIEW_W + 16; x += 8) {
        const y = fogY + layer * 6 + Math.sin((x + camX) * 0.06 + time * (1.5 + layer * 0.4)) * 3;
        pts.push([x0 + x, y]);
      }
      pts.push([x0 + VIEW_W + 16, fogY + 400]);
      d.poly(pts, color);
    }
    d.alpha = 1;
    for (let i = 0; i < 8; i++) {
      const x = camX + ((i * 47 + time * 20) % VIEW_W);
      const y = fogY - 4 - ((time * 15 + i * 13) % 14);
      d.rect(Math.round(x), Math.round(y), 1, 1, '#b48ad8');
    }
  }

  private drawMotes(d: Draw): void {
    const color = { pollen: '#fff6b0', dust: '#ffe7c4', sparkle: '#9ff3ff', snow: '#ffffff' }[this.theme.ambient];
    for (const m of this.motes) {
      d.alpha = this.theme.ambient === 'sparkle' ? 0.4 + 0.4 * Math.sin(m.phase * 3) : 0.8;
      d.rect(Math.round(m.x), Math.round(m.y), m.size, m.size, color);
    }
    d.alpha = 1;
  }
}
