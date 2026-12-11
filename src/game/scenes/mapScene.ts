import type { Draw } from '../../engine/draw';
import { rng } from '../../engine/math';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import type { Game } from '../game';
import { LEVELS, starfruitIds } from '../levels';
import { isPathOpen, nodeById, NODES, PATHS, pickPath, unrevealedPaths, type MapNode, type MapPath } from '../map/worldMap';
import { FlickSprite, Scarf } from '../render/companions';
import { hasExit, isCleared } from '../save';
import { DialogueBox } from '../ui/dialogueBox';
import { LevelScene } from './levelScene';
import type { Scene } from './scene';
import { TitleScene } from './titleScene';

const WALK_SPEED = 70;
const REVEAL_SPEED = 60;

interface Walk {
  points: (readonly [number, number])[];
  seg: number;
  t: number;
  to: string;
}

/** The overworld: walk between level dots on a tiny island. */
export class MapScene implements Scene {
  private node: MapNode;
  private x: number;
  private y: number;
  private walk: Walk | null = null;
  private time = 0;
  private facing: 1 | -1 = 1;
  private readonly dialogue: DialogueBox;
  /** Path currently being drawn in, with progress in pixels. */
  private reveal: { path: MapPath; progress: number; length: number } | null = null;
  private readonly revealQueue: MapPath[];
  private readonly scarf = new Scarf();
  private readonly flick = new FlickSprite();

  constructor(private readonly game: Game) {
    this.node = nodeById(game.save.node);
    this.x = this.node.x;
    this.y = this.node.y;
    this.dialogue = new DialogueBox((s) => game.sound(s), 'top');
    this.revealQueue = unrevealedPaths(game.save);
  }

  enter(): void {
    this.game.music('map');
    const save = this.game.save;
    if (!save.flags.includes('seen:campIntro')) {
      save.flags.push('seen:campIntro');
      this.game.persist();
      this.dialogue.start('campIntro');
    }
  }

  update(dt: number): void {
    this.time += dt;
    const input = this.game.input;
    this.scarf.update(this.x - this.facing, this.y - 6, this.facing, this.walk ? this.facing * 40 : 0, 0, dt, this.time);
    this.flick.update(this.x - this.facing * 9, this.y - 15, dt);

    if (this.dialogue.active) {
      this.dialogue.update(dt, input);
      return;
    }
    if (this.updateReveal(dt)) return;

    if (this.walk) {
      this.updateWalk(dt);
      return;
    }

    if (input.pressed('pause') || input.pressed('back')) {
      this.game.goto(() => new TitleScene(this.game));
      return;
    }
    const dx = input.moveX;
    const dy = input.moveY;
    if (dx !== 0 || dy !== 0) {
      const option = pickPath(this.node.id, dx, dy, this.game.save);
      if (option) {
        this.walk = { points: option.points, seg: 0, t: 0, to: option.to };
        this.game.sound('mapStep');
      }
    }
    if (input.pressed('jump') || input.pressed('confirm')) this.enterNode();
  }

  private updateReveal(dt: number): boolean {
    if (!this.reveal && this.revealQueue.length > 0) {
      const path = this.revealQueue.shift()!;
      this.reveal = { path, progress: 0, length: pathLength(path.points) };
    }
    if (!this.reveal) return false;
    const before = Math.floor(this.reveal.progress / 6);
    this.reveal.progress += REVEAL_SPEED * dt;
    if (Math.floor(this.reveal.progress / 6) !== before) this.game.sound('reveal');
    if (this.reveal.progress >= this.reveal.length) {
      this.game.save.revealed.push(this.reveal.path.id);
      this.game.persist();
      this.reveal = null;
    }
    return true;
  }

  private updateWalk(dt: number): void {
    const w = this.walk!;
    let move = WALK_SPEED * dt;
    while (move > 0 && w.seg < w.points.length - 1) {
      const [x0, y0] = w.points[w.seg];
      const [x1, y1] = w.points[w.seg + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      const remaining = len * (1 - w.t);
      if (move >= remaining) {
        move -= remaining;
        w.seg++;
        w.t = 0;
      } else {
        w.t += move / len;
        move = 0;
      }
      if (x1 !== x0) this.facing = x1 > x0 ? 1 : -1;
    }
    if (w.seg >= w.points.length - 1) {
      this.node = nodeById(w.to);
      this.x = this.node.x;
      this.y = this.node.y;
      this.walk = null;
      this.game.save.node = this.node.id;
      this.game.persist();
      this.game.sound('select');
      return;
    }
    const [x0, y0] = w.points[w.seg];
    const [x1, y1] = w.points[w.seg + 1];
    this.x = x0 + (x1 - x0) * w.t;
    this.y = y0 + (y1 - y0) * w.t;
  }

  private enterNode(): void {
    const save = this.game.save;
    if (this.node.kind === 'camp') {
      const id = save.finished ? 'campFinished' : save.switchOn ? 'campAfterSwitch' : 'campAgain';
      this.dialogue.start(id);
      this.game.sound('confirm');
      return;
    }
    const level = this.node.level!;
    this.game.sound('confirm');
    this.game.goto(() => new LevelScene(this.game, level));
  }

  // ------------------------------------------------------------- drawing

  drawWorld(d: Draw): void {
    this.drawSea(d);
    this.drawIsland(d);
    this.drawPaths(d);
    for (const n of NODES) this.drawNode(d, n);
    this.drawPlayer(d);
  }

  private drawSea(d: Draw): void {
    d.rect(0, 0, VIEW_W, VIEW_H, '#2b6cb0');
    const r = rng(42);
    for (let i = 0; i < 70; i++) {
      const x = (r() * VIEW_W + this.time * (4 + r() * 4)) % VIEW_W;
      const y = r() * VIEW_H;
      if (Math.sin(this.time * 2 + i) > 0) d.rect(Math.round(x), Math.round(y), 3, 1, '#5aa0e0');
    }
  }

  private drawIsland(d: Draw): void {
    // Beach ring, grass, then the mountain.
    const island: [number, number][] = [
      [30, 160], [24, 130], [50, 98], [70, 70], [120, 52], [170, 20], [215, 50], [262, 74], [290, 110], [280, 150], [230, 170], [140, 174], [60, 172],
    ];
    d.poly(island.map(([x, y]) => [x - 4, y + 4] as [number, number]), '#e8d8a0');
    d.poly(island, '#6fbf73');
    d.poly([[70, 140], [120, 70], [164, 30], [215, 70], [250, 120], [200, 130], [120, 150]], '#4f9a56');
    // Rocky mountain face with a snowy cap.
    d.poly([[110, 120], [140, 80], [164, 34], [190, 70], [235, 110], [180, 122]], '#8c6e5d');
    d.poly([[130, 95], [164, 34], [196, 80], [175, 70], [164, 78], [150, 68]], '#a88a76');
    d.poly([[150, 58], [164, 34], [180, 58], [172, 54], [164, 60], [157, 54]], '#f4f8ff');
    // Grotto mouth and a few trees.
    d.circle(100, 90, 9, '#2c2a5a');
    d.rect(91, 90, 18, 6, '#4f9a56');
    const r = rng(7);
    for (let i = 0; i < 14; i++) {
      const tx = 40 + r() * 230;
      const ty = 120 + r() * 40;
      if (Math.abs(tx - 160) < 40 && ty < 135) continue;
      d.rect(Math.round(tx), Math.round(ty) + 3, 1, 3, '#6b4226');
      d.circle(Math.round(tx), Math.round(ty) + 2, 3, '#3a8a3a');
    }
    // Camp hut with chimney smoke.
    d.rect(44, 138, 14, 9, '#a8724a');
    d.poly([[41, 139], [51, 130], [61, 139]], '#c8553d');
    d.rect(49, 142, 4, 5, '#3a2a1a');
    for (let i = 0; i < 3; i++) {
      const k = (this.time * 0.6 + i / 3) % 1;
      d.alpha = 1 - k;
      d.circle(56 + k * 6, 128 - k * 16, 1.5 + k * 2, '#e8e8f0');
    }
    d.alpha = 1;
  }

  private drawPaths(d: Draw): void {
    const save = this.game.save;
    for (const path of PATHS) {
      const open = isPathOpen(path, save);
      if (!open) continue;
      let limit = Infinity;
      if (this.reveal?.path === path) limit = this.reveal.progress;
      else if (this.revealQueue.includes(path)) continue;
      forEachDot(path.points, 6, limit, (x, y) => {
        d.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, '#5e4636');
        d.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, '#f4e9d0');
      });
    }
  }

  private drawNode(d: Draw, n: MapNode): void {
    const save = this.game.save;
    // Hide nodes that aren't reachable yet.
    const reachable = n.id === 'camp' || PATHS.some((p) => (p.to === n.id || p.from === n.id) && isPathOpen(p, save) && !this.revealQueue.includes(p) && this.reveal?.path !== p);
    if (!reachable) return;
    if (n.kind === 'camp') return;
    const level = n.level!;
    const cleared = isCleared(save, level);
    const allExits = cleared && (!n.secretExit || hasExit(save, level, 'secret'));
    const base = n.secretExit ? '#e84a5f' : '#ffcf3f';
    const pulse = !cleared && Math.sin(this.time * 5) > 0 ? 1 : 0;
    d.circle(n.x, n.y + 1, 6, '#1a1c2c');
    d.circle(n.x, n.y, 5 + pulse * 0.5, allExits ? '#5b7bd5' : base);
    d.circle(n.x - 1, n.y - 1, 2, allExits ? '#9fb6f0' : '#fff3c4');
    if (n.id === 'summit') {
      d.rect(n.x - 1, n.y - 14, 1, 10, '#d9d2c3');
      d.sprite(this.game.art.flag[Math.floor(this.time * 4) % 2], n.x, n.y - 14);
    }
  }

  private drawPlayer(d: Draw): void {
    const art = this.game.art;
    const bob = this.walk ? Math.abs(Math.sin(this.time * 12)) * 2 : 0;
    const frame = this.walk ? art.player.run[Math.floor(this.time * 10) % art.player.run.length] : art.player.idle;
    this.scarf.draw(d, '#ffcf3f', '#e8a317');
    d.sprite(frame, Math.round(this.x - 4), Math.round(this.y - 13 - bob), this.facing < 0);
    this.flick.draw(d, this.time, this.dialogue.speaker === 'flick', 0.8);
    if (this.node.kind === 'camp' && !this.walk) {
      d.sprite(art.npc.moss[Math.floor(this.time * 2) % 2], 30, 138);
    }
  }

  drawUI(d: Draw): void {
    if (!this.dialogue.active) this.drawBanner(d);
    this.dialogue.draw(d, this.game.art, this.time);
  }

  private drawBanner(d: Draw): void {
    const save = this.game.save;
    d.rect(0, VIEW_H - 22, VIEW_W, 22, 'rgba(10, 10, 24, 0.75)');
    if (this.walk || this.reveal) return;
    if (this.node.kind === 'camp') {
      d.text("MOSS'S CAMP", 8, VIEW_H - 17, { size: 7, color: '#ffffff' });
      d.text('Z: TALK   ARROWS: WALK', 8, VIEW_H - 8, { size: 5, color: '#c8c0e0' });
    } else {
      const level = LEVELS[this.node.level!];
      const ids = starfruitIds(level);
      const have = ids.filter((id) => save.berries.includes(id)).length;
      d.text(level.name.toUpperCase(), 8, VIEW_H - 17, { size: 7, color: '#ffffff' });
      d.text('Z: PLAY   ARROWS: WALK', 8, VIEW_H - 8, { size: 5, color: '#c8c0e0' });
      if (ids.length) {
        d.sprite(this.game.art.starfruit, VIEW_W - 44, VIEW_H - 18);
        d.text(`${have}/${ids.length}`, VIEW_W - 34, VIEW_H - 17, { size: 6, color: '#ffb36b' });
      }
      if (isCleared(save, level.id)) d.text('CLEAR', VIEW_W - 44, VIEW_H - 8, { size: 5, color: '#9fb6f0' });
    }
  }
}

function pathLength(points: readonly (readonly [number, number])[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return len;
}

/** Calls `fn` at evenly spaced points along a polyline, up to `limit` pixels. */
function forEachDot(points: readonly (readonly [number, number])[], spacing: number, limit: number, fn: (x: number, y: number) => void): void {
  let dist = 0;
  let next = spacing / 2;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    while (next <= dist + len && next <= limit) {
      const t = (next - dist) / len;
      fn(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      next += spacing;
    }
    dist += len;
  }
}
