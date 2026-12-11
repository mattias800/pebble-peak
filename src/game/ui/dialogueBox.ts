import { Draw } from '../../engine/draw';
import type { Controls } from '../../engine/input';
import { VIEW_W } from '../../engine/renderer';
import type { Art } from '../art/art';
import { CHARACTERS, DIALOGUE, type Line } from '../story/dialogue';

const CHARS_PER_SECOND = 45;
const TEXT_SIZE = 6;
const LINE_HEIGHT = 10;
const BOX = { x: 8, y: 116, w: VIEW_W - 16, h: 58 };
const PORTRAIT_SCALE = 3;

/**
 * Story dialogue with portraits and a typewriter effect. Confirm skips the
 * typing, then advances; the box closes after the last line.
 */
export class DialogueBox {
  private lines: readonly Line[] = [];
  private index = 0;
  private shown = 0;
  private t = 0;
  private blipTimer = 0;
  private openT = 0;
  onDone: (() => void) | null = null;

  constructor(
    private readonly sound: (name: string) => void,
    /** Where to draw: bottom by default, top when the action is low on screen. */
    public position: 'top' | 'bottom' = 'bottom',
  ) {}

  get active(): boolean {
    return this.lines.length > 0;
  }

  /** Line currently being spoken (for animating the speaker in-world). */
  get speaker(): Line['who'] | null {
    return this.active ? this.lines[this.index].who : null;
  }

  start(id: string, onDone?: () => void): void {
    const lines = DIALOGUE[id];
    if (!lines || lines.length === 0) {
      onDone?.();
      return;
    }
    this.lines = lines;
    this.index = 0;
    this.shown = 0;
    this.t = 0;
    this.openT = 0;
    this.onDone = onDone ?? null;
  }

  update(dt: number, input: Controls): void {
    if (!this.active) return;
    this.openT = Math.min(1, this.openT + dt * 6);
    this.t += dt;
    const text = this.lines[this.index].text;
    const full = this.shown >= text.length;
    if (!full) {
      this.shown = Math.min(text.length, this.shown + CHARS_PER_SECOND * dt);
      this.blipTimer -= dt;
      if (this.blipTimer <= 0) {
        this.sound('blip');
        this.blipTimer = 0.06;
      }
    }
    if (input.pressed('confirm') || input.pressed('dash')) {
      if (!full) {
        this.shown = text.length;
      } else if (this.index < this.lines.length - 1) {
        this.index++;
        this.shown = 0;
        this.sound('select');
      } else {
        this.lines = [];
        const cb = this.onDone;
        this.onDone = null;
        cb?.();
      }
    }
  }

  draw(d: Draw, art: Art, time: number): void {
    if (!this.active) return;
    const line = this.lines[this.index];
    const ch = CHARACTERS[line.who];
    const y = this.position === 'bottom' ? BOX.y : 6;
    const h = BOX.h * this.openT;
    const top = y + (BOX.h - h) / 2;
    d.rect(BOX.x, top, BOX.w, h, 'rgba(14, 12, 28, 0.92)');
    d.strokeRect(BOX.x, top, BOX.w, h, ch.color, 1);
    if (this.openT < 1) return;

    // Portrait with a gentle bob while talking.
    const talking = this.shown < line.text.length;
    const bob = talking ? Math.round(Math.sin(time * 14)) : 0;
    const portrait = art.portrait(line.who, line.mood ?? 'normal');
    const px = BOX.x + 6;
    const py = y + 5;
    d.rect(px - 1, py - 1, 16 * PORTRAIT_SCALE + 2, 16 * PORTRAIT_SCALE + 2, '#2a2540');
    d.sprite(portrait, px, py + bob, false, PORTRAIT_SCALE);

    const tx = px + 16 * PORTRAIT_SCALE + 8;
    d.text(ch.name.toUpperCase(), tx, y + 6, { size: 6, color: ch.color });
    const maxWidth = BOX.x + BOX.w - tx - 6;
    const visible = line.text.slice(0, Math.floor(this.shown));
    // Wrap the full text so words don't jump between lines while typing.
    const wrapped = Draw.wrap(line.text, maxWidth, TEXT_SIZE);
    let remaining = visible.length;
    wrapped.forEach((l, i) => {
      if (remaining <= 0) return;
      const part = l.slice(0, remaining);
      remaining -= l.length + 1;
      d.text(part, tx, y + 18 + i * LINE_HEIGHT, { size: TEXT_SIZE, color: '#f4f0ff' });
    });
    if (!talking && Math.sin(time * 6) > -0.3) {
      d.text(this.index < this.lines.length - 1 ? '>' : '*', BOX.x + BOX.w - 10, y + BOX.h - 10, { size: 5, color: ch.color });
    }
  }
}
