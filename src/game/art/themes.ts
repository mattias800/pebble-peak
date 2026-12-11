import type { Draw } from '../../engine/draw';
import { rng } from '../../engine/math';
import { VIEW_H, VIEW_W } from '../../engine/renderer';
import { TILE } from '../constants';
import type { ThemeName } from '../levels/types';
import type { LevelMap, RoomInfo } from '../world/levelMap';
import { Tile } from '../world/tiles';
import { canvas } from './art';

export interface Theme {
  skyTop: string;
  skyBottom: string;
  far: string;
  mid: string;
  ground: string;
  groundDark: string;
  groundLight: string;
  top: string;
  topLight: string;
  stone: string;
  stoneDark: string;
  stoneLight: string;
  spike: string;
  ambient: 'pollen' | 'dust' | 'sparkle' | 'snow';
  stars?: boolean;
  cave?: boolean;
}

export const THEMES: Readonly<Record<ThemeName, Theme>> = {
  meadow: {
    skyTop: '#6ec3f4', skyBottom: '#d4f1ff', far: '#9fd7c9', mid: '#6fbf73',
    ground: '#8a5a3b', groundDark: '#6b4226', groundLight: '#a8724a',
    top: '#5cbf4a', topLight: '#8ee06a',
    stone: '#9c8b7a', stoneDark: '#6f6256', stoneLight: '#c4b5a4',
    spike: '#e8e8f0', ambient: 'pollen',
  },
  cliffs: {
    skyTop: '#f59e6b', skyBottom: '#ffe0b0', far: '#e8a383', mid: '#c27a5c',
    ground: '#8c6e5d', groundDark: '#6d5244', groundLight: '#a88a76',
    top: '#b4a24a', topLight: '#d8c76a',
    stone: '#a89080', stoneDark: '#7a6658', stoneLight: '#cbb6a6',
    spike: '#f4ece4', ambient: 'dust',
  },
  grotto: {
    skyTop: '#151332', skyBottom: '#2c2a5a', far: '#23214a', mid: '#2e2b5e',
    ground: '#4a4a7a', groundDark: '#33335a', groundLight: '#6464a0',
    top: '#5ad1e8', topLight: '#9ff3ff',
    stone: '#4f4c86', stoneDark: '#36335f', stoneLight: '#6f6cad',
    spike: '#9ff3ff', ambient: 'sparkle', cave: true,
  },
  ridge: {
    skyTop: '#8fb0d8', skyBottom: '#e3edf8', far: '#bccbe0', mid: '#94a7c4',
    ground: '#6b7a99', groundDark: '#4f5b78', groundLight: '#8794b2',
    top: '#f4f8ff', topLight: '#ffffff',
    stone: '#8a95b0', stoneDark: '#626c88', stoneLight: '#b0bad2',
    spike: '#ffffff', ambient: 'snow',
  },
  summit: {
    skyTop: '#1d1638', skyBottom: '#7a4a7a', far: '#4a3666', mid: '#3a2a52',
    ground: '#5a4a6a', groundDark: '#3e3150', groundLight: '#76648a',
    top: '#e8e4f4', topLight: '#ffffff',
    stone: '#6a5a80', stoneDark: '#4a3d5e', stoneLight: '#8c7ca4',
    spike: '#f0e8ff', ambient: 'snow', stars: true,
  },
};

const ICE = { base: '#b8e6ff', light: '#e8f8ff', dark: '#7fbfe0' };

/**
 * Renders the static tiles of one room into an offscreen canvas. Dynamic
 * tiles (prize blocks, crumble blocks, outlines) are drawn every frame.
 */
export function renderRoomTiles(map: LevelMap, room: RoomInfo, theme: Theme): HTMLCanvasElement {
  const c = canvas(room.rect.w, room.rect.h);
  const ctx = c.getContext('2d')!;
  const x0 = room.rect.x / TILE;
  const y0 = room.rect.y / TILE;
  const cols = room.rect.w / TILE;
  const rows = room.rect.h / TILE;
  const random = rng(room.index * 7919 + map.width);
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const solidish = (tx: number, ty: number) => {
    const t = map.get(tx, ty);
    return t === Tile.Ground || t === Tile.Stone || t === Tile.Ice || t === Tile.Void;
  };

  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const tx = x0 + rx;
      const ty = y0 + ry;
      const t = map.get(tx, ty);
      const px = rx * TILE;
      const py = ry * TILE;
      if (t === Tile.Ground || t === Tile.Ice) {
        const exposedTop = !solidish(tx, ty - 1);
        fill(px, py, TILE, TILE, theme.ground);
        // Speckles for texture.
        for (let i = 0; i < 3; i++) {
          fill(px + Math.floor(random() * 7), py + Math.floor(random() * 7), 1, 1, random() > 0.5 ? theme.groundDark : theme.groundLight);
        }
        if (!solidish(tx - 1, ty)) fill(px, py, 1, TILE, theme.groundDark);
        if (!solidish(tx + 1, ty)) fill(px + TILE - 1, py, 1, TILE, theme.groundDark);
        if (!solidish(tx, ty + 1)) fill(px, py + TILE - 1, TILE, 1, theme.groundDark);
        if (t === Tile.Ice) {
          fill(px, py, TILE, 4, ICE.base);
          fill(px, py, TILE, 1, ICE.light);
          fill(px + 1 + Math.floor(random() * 4), py + 1, 2, 1, ICE.light);
          fill(px, py + 4, TILE, 1, ICE.dark);
        } else if (exposedTop) {
          fill(px, py, TILE, 3, theme.top);
          fill(px, py, TILE, 1, theme.topLight);
          // Little tufts hanging over the edge.
          if (random() > 0.5) fill(px + Math.floor(random() * 6), py + 3, 2, 1, theme.top);
          if (random() > 0.7) fill(px + Math.floor(random() * 7), py - 1, 1, 1, theme.top);
        }
      } else if (t === Tile.Stone) {
        fill(px, py, TILE, TILE, theme.stone);
        fill(px, py, TILE, 1, theme.stoneLight);
        fill(px, py, 1, TILE, theme.stoneLight);
        fill(px, py + TILE - 1, TILE, 1, theme.stoneDark);
        fill(px + TILE - 1, py, 1, TILE, theme.stoneDark);
        if ((tx + ty) % 2 === 0) fill(px + 3, py + 3, 2, 2, theme.stoneDark);
      } else if (t === Tile.OneWay) {
        fill(px, py, TILE, 3, theme.stoneLight);
        fill(px, py + 2, TILE, 1, theme.stoneDark);
        fill(px + 1, py + 3, 1, 3, theme.stoneDark);
        fill(px + 6, py + 3, 1, 3, theme.stoneDark);
      } else if (t >= Tile.SpikeUp && t <= Tile.SpikeRight) {
        drawSpikes(ctx, t, px, py, theme.spike);
      }
    }
  }
  return c;
}

function drawSpikes(ctx: CanvasRenderingContext2D, t: number, px: number, py: number, color: string): void {
  ctx.fillStyle = color;
  // Two 4px-wide triangles per tile, drawn as stacked 1px lines from base to tip.
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 4; k++) {
      const len = 4 - k;
      const across = i * 4 + Math.floor(k / 2);
      switch (t) {
        case Tile.SpikeUp:
          ctx.fillRect(px + across, py + 7 - k, len, 1);
          break;
        case Tile.SpikeDown:
          ctx.fillRect(px + across, py + k, len, 1);
          break;
        case Tile.SpikeLeft:
          ctx.fillRect(px + 7 - k, py + across, 1, len);
          break;
        case Tile.SpikeRight:
          ctx.fillRect(px + k, py + across, 1, len);
          break;
      }
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  if (t === Tile.SpikeUp) ctx.fillRect(px, py + 7, 8, 1);
  if (t === Tile.SpikeDown) ctx.fillRect(px, py, 8, 1);
  if (t === Tile.SpikeLeft) ctx.fillRect(px + 7, py, 1, 8);
  if (t === Tile.SpikeRight) ctx.fillRect(px, py, 1, 8);
}

/** Draws the per-frame tiles: prize/message blocks, crumble and outline blocks. */
export function drawDynamicTiles(
  d: Draw,
  map: LevelMap,
  room: RoomInfo,
  theme: Theme,
  time: number,
  bumps: ReadonlyMap<number, number>,
  crumbles: ReadonlyMap<number, { t: number; gone: boolean }>,
): void {
  map.forRoomTiles(room, (idx, tx, ty) => {
    const t = map.tiles[idx];
    if (t !== Tile.Prize && t !== Tile.PrizeUsed && t !== Tile.Message && t !== Tile.Crumble && t !== Tile.Outline) return;
    const bump = bumps.get(idx);
    const px = tx * TILE;
    const py = ty * TILE - (bump ? Math.sin((bump / 0.2) * Math.PI) * 3 : 0);
    switch (t) {
      case Tile.Prize: {
        const glow = (Math.sin(time * 4 + tx) + 1) / 2;
        d.rect(px, py, 8, 8, '#1a1c2c');
        d.rect(px + 1, py + 1, 6, 6, glow > 0.5 ? '#ffcf3f' : '#f4b41a');
        d.rect(px + 1, py + 1, 6, 1, '#fff3a0');
        // A little four-point sparkle emblem.
        d.rect(px + 3, py + 2, 2, 4, '#c87a12');
        d.rect(px + 2, py + 3, 4, 2, '#c87a12');
        break;
      }
      case Tile.PrizeUsed:
        d.rect(px, py, 8, 8, '#1a1c2c');
        d.rect(px + 1, py + 1, 6, 6, '#8a6a52');
        d.rect(px + 2, py + 2, 1, 1, '#5e4636');
        d.rect(px + 5, py + 5, 1, 1, '#5e4636');
        break;
      case Tile.Message:
        d.rect(px, py, 8, 8, '#1a1c2c');
        d.rect(px + 1, py + 1, 6, 6, '#e9f5db');
        d.rect(px + 2, py + 2, 4, 1, '#5d6b8a');
        d.rect(px + 2, py + 4, 3, 1, '#5d6b8a');
        break;
      case Tile.Crumble: {
        const c = crumbles.get(idx);
        const shake = c && !c.gone ? Math.round(Math.sin(time * 60) * 1) : 0;
        d.rect(px + shake, py, 8, 8, theme.groundDark);
        d.rect(px + 1 + shake, py + 1, 6, 6, theme.groundLight);
        d.rect(px + 2 + shake, py + 2, 1, 3, theme.groundDark);
        d.rect(px + 5 + shake, py + 3, 1, 3, theme.groundDark);
        break;
      }
      case Tile.Outline:
        if (map.switchOn) {
          d.rect(px, py, 8, 8, '#1a1c2c');
          d.rect(px + 1, py + 1, 6, 6, '#2e86de');
          d.rect(px + 1, py + 1, 6, 1, '#7fc8f8');
        } else {
          // Dotted outline.
          for (let i = 0; i < 8; i += 2) {
            d.rect(px + i, py, 1, 1, '#7fc8f8');
            d.rect(px + i + 1, py + 7, 1, 1, '#7fc8f8');
            d.rect(px, py + i + 1, 1, 1, '#7fc8f8');
            d.rect(px + 7, py + i, 1, 1, '#7fc8f8');
          }
        }
        break;
    }
  });
}

/** Parallax background for a theme. `camX/camY` are the camera position. */
export function drawBackground(d: Draw, theme: Theme, camX: number, camY: number, time: number, seed: number): void {
  const g = d.ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(1, theme.skyBottom);
  d.ctx.fillStyle = g;
  d.ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (theme.stars) {
    const r = rng(seed);
    for (let i = 0; i < 60; i++) {
      const x = (r() * VIEW_W * 1.5 - camX * 0.05) % VIEW_W;
      const y = (r() * VIEW_H * 0.7 - camY * 0.03) % VIEW_H;
      const tw = Math.sin(time * (1 + r() * 2) + i) > 0.3;
      if (tw) d.rect((x + VIEW_W) % VIEW_W, (y + VIEW_H) % VIEW_H, 1, 1, i % 7 === 0 ? '#ffd23f' : '#ffffff');
    }
  }

  if (theme.cave) {
    drawCaveBackground(d, theme, camX, camY, time, seed);
    return;
  }

  // Far mountains.
  drawRidgeLine(d, theme.far, camX * 0.15, camY * 0.05, 90, 40, seed, 60);
  // Clouds.
  const r = rng(seed + 3);
  d.alpha = theme.stars ? 0.15 : 0.7;
  for (let i = 0; i < 6; i++) {
    const w = 20 + r() * 30;
    const x = ((r() * 600 - camX * 0.25 + time * (3 + r() * 4)) % 600 + 600) % 600 - 100;
    const y = 15 + r() * 50 - camY * 0.05;
    d.rect(x, y, w, 5, '#ffffff');
    d.rect(x + 5, y - 3, w - 12, 4, '#ffffff');
  }
  d.alpha = 1;
  // Near hills.
  drawRidgeLine(d, theme.mid, camX * 0.35, camY * 0.12, 125, 25, seed + 1, 40);
}

function drawRidgeLine(d: Draw, color: string, offX: number, offY: number, baseY: number, amp: number, seed: number, step: number): void {
  const r = rng(seed);
  const peaks: number[] = [];
  for (let i = 0; i < 32; i++) peaks.push(r() * amp);
  const pts: [number, number][] = [[0, VIEW_H]];
  const start = Math.floor(offX / step);
  for (let i = -1; i <= Math.ceil(VIEW_W / step) + 1; i++) {
    const idx = (((start + i) % peaks.length) + peaks.length) % peaks.length;
    const x = (start + i) * step - offX;
    pts.push([x, baseY - peaks[idx] - offY]);
  }
  pts.push([VIEW_W, VIEW_H]);
  d.poly(pts, color);
}

function drawCaveBackground(d: Draw, theme: Theme, camX: number, camY: number, time: number, seed: number): void {
  const r = rng(seed);
  // Stalactites.
  for (let i = 0; i < 14; i++) {
    const x = ((r() * 500 - camX * 0.3) % 500 + 500) % 500 - 50;
    const h = 20 + r() * 40;
    d.poly([[x, 0], [x + 10, 0], [x + 5, h - camY * 0.05]], theme.mid);
  }
  // Glowing crystals in the distance.
  for (let i = 0; i < 10; i++) {
    const x = ((r() * 500 - camX * 0.2) % 500 + 500) % 500 - 50;
    const y = 60 + r() * 110 - camY * 0.08;
    const glow = 0.3 + 0.3 * Math.sin(time * 1.5 + i);
    d.alpha = glow;
    d.circle(x, y, 6, '#5ad1e8');
    d.alpha = 1;
    d.poly([[x - 2, y + 3], [x, y - 5], [x + 2, y + 3]], '#9ff3ff');
  }
}
