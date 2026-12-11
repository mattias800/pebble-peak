import type { Draw } from '../../engine/draw';
import type { Art } from '../art/art';

export interface HudData {
  coins: number;
  berries: number;
  berriesTotal: number;
  deaths: number;
}

/** Small always-on counters in the top-left corner. */
export function drawHud(d: Draw, art: Art, data: HudData, time: number): void {
  d.rect(4, 4, 104, 12, 'rgba(10, 10, 24, 0.55)');
  d.sprite(art.coin[Math.floor(time * 8) % art.coin.length], 7, 6);
  d.text(String(data.coins).padStart(3, '0'), 17, 7, { size: 6, color: '#ffe08a', shadow: '#000' });
  if (data.berriesTotal > 0) {
    d.sprite(art.starfruit, 42, 6);
    d.text(`${data.berries}/${data.berriesTotal}`, 52, 7, { size: 6, color: '#ffb36b', shadow: '#000' });
  }
  drawSkull(d, 78, 7);
  d.text(String(data.deaths), 87, 7, { size: 6, color: '#f4f0ff', shadow: '#000' });
}

function drawSkull(d: Draw, x: number, y: number): void {
  d.rect(x + 1, y, 5, 4, '#f4f0ff');
  d.rect(x, y + 1, 7, 3, '#f4f0ff');
  d.rect(x + 2, y + 4, 3, 2, '#f4f0ff');
  d.rect(x + 1, y + 2, 2, 1, '#1a1c2c');
  d.rect(x + 4, y + 2, 2, 1, '#1a1c2c');
}

/** Iris wipe: everything outside a circle of radius `r` around (x, y) goes black. */
export function drawIris(d: Draw, x: number, y: number, r: number, w: number, h: number): void {
  const ctx = d.ctx;
  ctx.save();
  ctx.fillStyle = '#0b0b14';
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.restore();
}
