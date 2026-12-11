import type { Draw } from '../../engine/draw';

/**
 * A screen of the game. Each frame the world layer (low-res, pixel perfect)
 * is drawn first, then the UI layer (same coordinates, crisp text).
 */
export interface Scene {
  /** Called once when the scene becomes active (after the fade-in starts). */
  enter?(): void;
  update(dt: number): void;
  drawWorld(d: Draw): void;
  drawUI(d: Draw): void;
}
