import { Draw } from '../../engine/draw';
import type { Controls } from '../../engine/input';
import { VIEW_H, VIEW_W } from '../../engine/renderer';

const SIZE = 6;
const LINE = 10;
const WIDTH = 220;

/** The text panel shown when you bump a message block. */
export class MessageBox {
  private text = '';
  private t = 0;
  onClose: (() => void) | null = null;

  get active(): boolean {
    return this.text !== '';
  }

  open(text: string, onClose?: () => void): void {
    this.text = text;
    this.t = 0;
    this.onClose = onClose ?? null;
  }

  update(dt: number, input: Controls): void {
    if (!this.active) return;
    this.t += dt;
    if (this.t > 0.25 && (input.pressed('confirm') || input.pressed('dash') || input.pressed('pause'))) {
      this.text = '';
      const cb = this.onClose;
      this.onClose = null;
      cb?.();
    }
  }

  draw(d: Draw, time: number): void {
    if (!this.active) return;
    const lines = Draw.wrap(this.text, WIDTH - 20, SIZE);
    const h = lines.length * LINE + 26;
    const k = Math.min(1, this.t * 8);
    const w = WIDTH * k;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2 - 10;
    d.rect(x, y, w, h, 'rgba(10, 12, 30, 0.94)');
    d.strokeRect(x, y, w, h, '#e9f5db', 1);
    d.strokeRect(x + 2, y + 2, w - 4, h - 4, '#5d6b8a', 1);
    if (k < 1) return;
    lines.forEach((l, i) => d.text(l, x + 10, y + 10 + i * LINE, { size: SIZE, color: '#f4f0ff' }));
    if (Math.sin(time * 6) > -0.3) d.text('Z', x + w - 14, y + h - 10, { size: 5, color: '#ffd23f' });
  }
}
