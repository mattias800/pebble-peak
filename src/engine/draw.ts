/**
 * Thin immediate-mode drawing helper over a 2D canvas context.
 *
 * Coordinates are always in game pixels (the 320x180 virtual screen). The
 * `scale` is how many device pixels one game pixel covers: 1 for the low-res
 * world buffer, and the display scale for the crisp UI layer.
 */

export const FONT_FAMILY = '"Press Start 2P", monospace';

export type Align = 'left' | 'center' | 'right';

export interface TextOptions {
  size?: number;
  color?: string;
  align?: Align;
  /** Draws a 1px drop shadow in this colour. */
  shadow?: string;
  alpha?: number;
}

export class Draw {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    public scale: number,
  ) {}

  /** Resets the transform to the base game-pixel scale. */
  reset(): void {
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.imageSmoothingEnabled = false;
  }

  save(): void {
    this.ctx.save();
  }

  restore(): void {
    this.ctx.restore();
  }

  translate(x: number, y: number): void {
    this.ctx.translate(x, y);
  }

  set alpha(a: number) {
    this.ctx.globalAlpha = Math.max(0, Math.min(1, a));
  }

  get alpha(): number {
    return this.ctx.globalAlpha;
  }

  clear(color: string, w: number, h: number): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, w, h);
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  strokeRect(x: number, y: number, w: number, h: number, color: string, width = 1): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.strokeRect(x + width / 2, y + width / 2, w - width, h - width);
  }

  circle(x: number, y: number, r: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    this.ctx.fill();
  }

  ring(x: number, y: number, r: number, color: string, width = 1): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    this.ctx.stroke();
  }

  line(x1: number, y1: number, x2: number, y2: number, color: string, width = 1): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
  }

  poly(points: readonly (readonly [number, number])[], color: string): void {
    if (points.length === 0) return;
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) this.ctx.lineTo(points[i][0], points[i][1]);
    this.ctx.closePath();
    this.ctx.fill();
  }

  /** Draws an image with its top-left at (x, y), optionally mirrored. */
  sprite(img: CanvasImageSource & { width: number; height: number }, x: number, y: number, flipX = false, scale = 1): void {
    const w = img.width * scale;
    const h = img.height * scale;
    if (!flipX) {
      this.ctx.drawImage(img, Math.round(x), Math.round(y), w, h);
      return;
    }
    this.ctx.save();
    this.ctx.translate(Math.round(x) + w, Math.round(y));
    this.ctx.scale(-1, 1);
    this.ctx.drawImage(img, 0, 0, w, h);
    this.ctx.restore();
  }

  text(str: string, x: number, y: number, opts: TextOptions = {}): void {
    const { size = 8, color = '#fff', align = 'left', shadow, alpha } = opts;
    const ctx = this.ctx;
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha *= alpha;
    ctx.font = `${size}px ${FONT_FAMILY}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = align;
    if (shadow) {
      ctx.fillStyle = shadow;
      ctx.fillText(str, x + size / 8, y + size / 8);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  /** Press Start 2P is monospaced with square glyphs: width = size per char. */
  static measure(str: string, size = 8): number {
    return str.length * size;
  }

  /** Greedy word wrap for the monospaced font. */
  static wrap(str: string, maxWidth: number, size = 8): string[] {
    const maxChars = Math.max(1, Math.floor(maxWidth / size));
    const lines: string[] = [];
    for (const paragraph of str.split('\n')) {
      let line = '';
      for (const word of paragraph.split(' ')) {
        const candidate = line ? `${line} ${word}` : word;
        if (candidate.length > maxChars && line) {
          lines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      lines.push(line);
    }
    return lines;
  }
}
