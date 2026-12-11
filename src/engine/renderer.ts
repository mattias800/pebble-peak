import { Draw } from './draw';

export const VIEW_W = 320;
export const VIEW_H = 180;

/**
 * Owns the display canvas and a low-res world buffer.
 *
 * Each frame: the scene draws the world into {@link world} (320x180, pixel
 * perfect), {@link present} blits it scaled up onto the display, then the
 * scene draws UI directly onto {@link ui}, which shares game-pixel
 * coordinates but renders text and shapes at full display resolution.
 */
export class Renderer {
  readonly world: Draw;
  readonly ui: Draw;
  private readonly buffer: HTMLCanvasElement;
  private displayScale = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.buffer = document.createElement('canvas');
    this.buffer.width = VIEW_W;
    this.buffer.height = VIEW_H;
    const bctx = this.buffer.getContext('2d');
    const dctx = canvas.getContext('2d');
    if (!bctx || !dctx) throw new Error('Canvas 2D is not supported');
    this.world = new Draw(bctx, 1);
    this.ui = new Draw(dctx, 1);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    // Prefer integer scaling for crisp pixels, fall back to fractional on tiny windows.
    const cssScale = fit >= 1 ? Math.floor(fit) : fit;
    this.canvas.style.width = `${VIEW_W * cssScale}px`;
    this.canvas.style.height = `${VIEW_H * cssScale}px`;
    this.displayScale = cssScale * dpr;
    this.canvas.width = Math.round(VIEW_W * this.displayScale);
    this.canvas.height = Math.round(VIEW_H * this.displayScale);
    this.ui.scale = this.displayScale;
  }

  beginFrame(): void {
    this.world.reset();
    this.world.clear('#000', VIEW_W, VIEW_H);
  }

  /** Copies the world buffer to the display and prepares the UI layer. */
  present(): void {
    const ctx = this.ui.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buffer, 0, 0, this.canvas.width, this.canvas.height);
    this.ui.reset();
  }
}
