import type { Draw } from '../../engine/draw';
import { rng } from '../../engine/math';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import type { Game } from '../game';
import { TOTAL_STARFRUIT } from '../levels';
import { FlickSprite } from '../render/companions';
import { MapScene } from './mapScene';
import type { Scene } from './scene';

/** Sunrise over the island, then credits and the final tally. */
export class EndingScene implements Scene {
  private time = 0;
  private readonly flick = new FlickSprite();

  constructor(private readonly game: Game) {}

  enter(): void {
    this.game.music('ending');
  }

  update(dt: number): void {
    this.time += dt;
    this.flick.update(VIEW_W / 2 + 14, 118 + Math.sin(this.time * 2) * 2, dt);
    if (this.time > 6 && this.game.input.pressed('confirm')) {
      this.game.save.node = 'summit';
      this.game.persist();
      this.game.goto(() => new MapScene(this.game));
    }
  }

  drawWorld(d: Draw): void {
    const rise = Math.min(1, this.time / 8);
    const g = d.ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, rise > 0.5 ? '#4a6fb5' : '#2b1e4a');
    g.addColorStop(0.6, '#f59e6b');
    g.addColorStop(1, '#ffe0b0');
    d.ctx.fillStyle = g;
    d.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // The sun climbing out of the sea.
    d.circle(240, 120 - rise * 50, 18, '#fff3c4');
    d.alpha = 0.3;
    d.circle(240, 120 - rise * 50, 28, '#ffd23f');
    d.alpha = 1;
    // Sea with glints.
    d.rect(0, 130, VIEW_W, 50, '#2b6cb0');
    const r = rng(3);
    for (let i = 0; i < 40; i++) {
      const x = (r() * VIEW_W + this.time * 6) % VIEW_W;
      const y = 132 + r() * 46;
      if (Math.sin(this.time * 3 + i) > 0.2) d.rect(Math.round(x), Math.round(y), 3, 1, '#ffe0b0');
    }
    // The summit rock Pim and Flick are standing on.
    d.poly([[110, 180], [130, 132], [190, 132], [210, 180]], '#5a4a6a');
    d.rect(130, 132, 60, 3, '#e8e4f4');
    d.rect(148, 112, 1, 20, '#d9d2c3');
    d.sprite(this.game.art.flag[Math.floor(this.time * 4) % 2], 149, 112);
    d.sprite(this.game.art.player.idle, VIEW_W / 2 - 4, 120);
    d.rect(VIEW_W / 2 - 3, 126, 5, 1, '#ffcf3f');
    this.flick.draw(d, this.time, false, 1.6);
  }

  drawUI(d: Draw): void {
    const save = this.game.save;
    const a = (t: number) => Math.max(0, Math.min(1, (this.time - t) / 1));
    d.text('PEBBLE PEAK', VIEW_W / 2, 14, { size: 14, align: 'center', color: '#ffffff', shadow: '#3a2a52', alpha: a(0.5) });
    d.text('Thanks for climbing the smallest mountain in the world.', VIEW_W / 2, 34, { size: 4, align: 'center', color: '#ffffff', shadow: '#3a2a52', alpha: a(1.5) });
    const mins = Math.floor(save.time / 60);
    const secs = Math.floor(save.time % 60).toString().padStart(2, '0');
    const stats = [
      `TIME ${mins}:${secs}`,
      `FALLS ${save.deaths}`,
      `STARFRUIT ${save.berries.length}/${TOTAL_STARFRUIT}`,
      `COINS ${save.coins}`,
    ];
    stats.forEach((s, i) => d.text(s, 14, 52 + i * 11, { size: 5, color: '#fff3c4', shadow: '#3a2a52', alpha: a(2.5 + i * 0.4) }));
    if (save.berries.length >= TOTAL_STARFRUIT) {
      d.text('Every starfruit! Wow.', 14, 100, { size: 5, color: '#ffb36b', shadow: '#3a2a52', alpha: a(4.5) });
    }
    if (this.time > 6 && Math.sin(this.time * 4) > -0.3) {
      d.text('Z: back to the map', VIEW_W / 2, VIEW_H - 10, { size: 5, align: 'center', color: '#ffffff', shadow: '#1a1c2c' });
    }
  }
}
