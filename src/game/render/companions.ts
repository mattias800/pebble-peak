import type { Draw } from '../../engine/draw';
import { lerp } from '../../engine/math';

const SEGMENTS = 6;
const SEG_LEN = 2;

/**
 * Pim's scarf: a short rope that trails behind, coloured by dash state
 * (gold = dash ready, slate blue = used).
 */
export class Scarf {
  private pts: { x: number; y: number }[] = [];

  reset(x: number, y: number): void {
    this.pts = Array.from({ length: SEGMENTS }, () => ({ x, y }));
  }

  update(anchorX: number, anchorY: number, facing: number, vx: number, vy: number, dt: number, time: number): void {
    if (this.pts.length === 0) this.reset(anchorX, anchorY);
    this.pts[0].x = anchorX;
    this.pts[0].y = anchorY;
    for (let i = 1; i < this.pts.length; i++) {
      const p = this.pts[i];
      const prev = this.pts[i - 1];
      // Drift backwards and slightly down, with a little flutter.
      p.x += (-facing * 30 - vx * 0.3) * dt;
      p.y += (12 - vy * 0.2 + Math.sin(time * 10 + i) * 8) * dt;
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      p.x = prev.x + (dx / len) * SEG_LEN;
      p.y = prev.y + (dy / len) * SEG_LEN;
    }
  }

  draw(d: Draw, color: string, shade: string): void {
    for (let i = this.pts.length - 1; i >= 1; i--) {
      const p = this.pts[i];
      const size = i === this.pts.length - 1 ? 2 : 2;
      d.rect(Math.round(p.x) - 1, Math.round(p.y) - 1, size, size, i % 2 ? color : shade);
    }
  }
}

/**
 * Flick, the ember spirit, floating at Pim's shoulder. Purely visual.
 */
export class FlickSprite {
  x = 0;
  y = 0;
  private initialised = false;

  update(targetX: number, targetY: number, dt: number): void {
    if (!this.initialised) {
      this.x = targetX;
      this.y = targetY;
      this.initialised = true;
    }
    const k = 1 - Math.pow(0.02, dt);
    this.x = lerp(this.x, targetX, k);
    this.y = lerp(this.y, targetY, k);
  }

  draw(d: Draw, time: number, talking = false, brightness = 1): void {
    const bob = Math.sin(time * 3) * 1.5;
    const x = Math.round(this.x);
    const y = Math.round(this.y + bob);
    const flicker = Math.sin(time * 20) * 0.5;
    d.alpha = 0.18 * brightness;
    d.circle(x, y, 7 + flicker + (talking ? 1 : 0), '#ffb347');
    d.alpha = 0.35 * brightness;
    d.circle(x, y, 4, '#ffd23f');
    d.alpha = 1;
    // Flame body.
    d.rect(x - 2, y - 1, 5, 4, '#ff7b54');
    d.rect(x - 1, y - 3, 3, 2, '#ff7b54');
    d.rect(x, y - 4 - (Math.sin(time * 12) > 0 ? 1 : 0), 1, 1, '#ff7b54');
    d.rect(x - 1, y, 3, 3, '#ffd23f');
    d.rect(x, y - 2, 1, 2, '#ffd23f');
    // Eyes.
    d.rect(x - 1, y, 1, 1, '#1a1c2c');
    d.rect(x + 1, y, 1, 1, '#1a1c2c');
  }
}
