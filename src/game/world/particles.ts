import { rng } from '../../engine/math';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
}

export interface ParticleOptions {
  count?: number;
  color?: string | readonly string[];
  speed?: number;
  /** Direction in radians; with `spread` limits the emission cone. */
  angle?: number;
  spread?: number;
  life?: number;
  size?: number;
  gravity?: number;
  drag?: number;
  /** Random offset from the emission point. */
  jitter?: number;
}

/** A plain particle pool. Rendering lives in the scene. */
export class Particles {
  readonly list: Particle[] = [];
  private random = rng(1234);

  emit(x: number, y: number, opts: ParticleOptions = {}): void {
    const {
      count = 6,
      color = '#ffffff',
      speed = 40,
      angle = -Math.PI / 2,
      spread = Math.PI * 2,
      life = 0.5,
      size = 1,
      gravity = 0,
      drag = 0,
      jitter = 0,
    } = opts;
    for (let i = 0; i < count; i++) {
      const a = angle + (this.random() - 0.5) * spread;
      const s = speed * (0.5 + this.random() * 0.5);
      const c = typeof color === 'string' ? color : color[Math.floor(this.random() * color.length)];
      const l = life * (0.6 + this.random() * 0.4);
      this.list.push({
        x: x + (this.random() - 0.5) * jitter * 2,
        y: y + (this.random() - 0.5) * jitter * 2,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: l,
        maxLife: l,
        color: c,
        size,
        gravity,
        drag,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  clear(): void {
    this.list.length = 0;
  }
}
