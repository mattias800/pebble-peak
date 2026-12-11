import type { CharacterId } from '../levels/types';
import type { Mood } from '../story/dialogue';
import {
  COIN, CRYSTAL, FLAG, FLYER, KEY, KEYHOLE, MOSS_SMALL, PALETTE, PIM, PORTRAIT, PORTRAIT_FACE, SPINY, SPRING,
  SPRING_PRESSED, STARFRUIT, SWITCH_DOWN, SWITCH_UP, TALK_PROMPT, WALKER, WALKER_FLAT, WREN_SMALL, type SpriteData,
} from './sprites';

export type Sprite = HTMLCanvasElement;

export interface PlayerFrames {
  idle: Sprite;
  run: Sprite[];
  jump: Sprite;
  fall: Sprite;
  climb: Sprite[];
  /** Red flash frames used when stamina runs low. */
  climbTired: Sprite[];
  dash: Sprite;
}

/** Every bitmap the game draws, rasterised once on startup. */
export interface Art {
  player: PlayerFrames;
  /** Silhouette of the dash pose, used for dash afterimages. */
  playerGhost: Sprite;
  coin: Sprite[];
  starfruit: Sprite;
  starfruitGhost: Sprite;
  key: Sprite;
  crystal: Sprite;
  crystalOutline: Sprite;
  spring: Sprite;
  springPressed: Sprite;
  walker: Sprite[];
  walkerFlat: Sprite;
  spiny: Sprite[];
  flyer: Sprite[];
  keyhole: Sprite;
  switchUp: Sprite;
  switchDown: Sprite;
  flag: Sprite[];
  talkPrompt: Sprite;
  npc: Record<CharacterId, Sprite[]>;
  portrait(who: CharacterId, mood: Mood): Sprite;
}

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Rasterises text pixel art. `recolor` maps every opaque pixel to one colour. */
export function makeSprite(rows: SpriteData, recolor?: string): Sprite {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const c = canvas(w, h);
  const ctx = c.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = recolor ?? PALETTE[ch];
      if (!color) throw new Error(`Unknown palette char '${ch}'`);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

function mirror(rows: SpriteData): string[] {
  return rows.map((r) => [...r].reverse().join(''));
}

function replaceRow(rows: SpriteData, y: number, row: string): string[] {
  return rows.map((r, i) => (i === y ? row : r));
}

/** Derives mood variants from a portrait by swapping eye/mouth rows. */
function portraitVariant(who: CharacterId, mood: Mood): string[] {
  let rows: string[] = [...PORTRAIT[who]];
  const face = PORTRAIT_FACE[who];
  if (mood === 'happy') {
    // Eyes become little arcs; mouth opens.
    const [first, ...rest] = face.eyes;
    const eyeRow = rows[first];
    const skin = eyeRow[2];
    rows = replaceRow(rows, first, eyeRow.replace(/e/g, 'k'));
    for (const y of rest) rows = replaceRow(rows, y, rows[y].replace(/e/g, skin));
    rows = replaceRow(rows, face.mouth, rows[face.mouth].replace(/m/g, 'k'));
  } else if (mood === 'worried') {
    // Raised brows above the eyes and a small sweat drop.
    const browY = face.eyes[0] - 1;
    const eyeCols = [...rows[face.eyes[0]]].map((ch, i) => (ch === 'e' ? i : -1)).filter((i) => i >= 0);
    const brow = [...rows[browY]];
    for (const col of eyeCols) if (brow[col] !== '.' && brow[col] !== 'k') brow[col] = 'k';
    rows = replaceRow(rows, browY, brow.join(''));
    const dropRow = [...rows[face.eyes[0] + 1]];
    if (dropRow[14] !== undefined) dropRow[14] = 'n';
    rows = replaceRow(rows, face.eyes[0] + 1, dropRow.join(''));
  }
  return rows;
}

export function buildArt(): Art {
  const s = (rows: SpriteData) => makeSprite(rows);
  const coinFrames = [s(COIN[0]), s(COIN[1]), s(COIN[2]), s(mirror(COIN[1]))];
  const portraits = new Map<string, Sprite>();

  return {
    player: {
      idle: s(PIM.idle),
      run: PIM.run.map(s),
      jump: s(PIM.jump),
      fall: s(PIM.fall),
      climb: PIM.climb.map(s),
      climbTired: PIM.climb.map((f) => makeSprite(f, '#ff5a5a')),
      dash: s(PIM.dash),
    },
    playerGhost: makeSprite(PIM.dash, '#7fc8f8'),
    coin: coinFrames,
    starfruit: s(STARFRUIT),
    starfruitGhost: makeSprite(STARFRUIT, 'rgba(140, 180, 255, 0.55)'),
    key: s(KEY),
    crystal: s(CRYSTAL),
    crystalOutline: makeSprite(CRYSTAL.map((r) => r.replace(/[^.]/g, (ch) => (ch === 'k' ? 'k' : '.'))), 'rgba(90, 209, 232, 0.5)'),
    spring: s(SPRING),
    springPressed: s(SPRING_PRESSED),
    walker: WALKER.map(s),
    walkerFlat: s(WALKER_FLAT),
    spiny: SPINY.map(s),
    flyer: FLYER.map(s),
    keyhole: s(KEYHOLE),
    switchUp: s(SWITCH_UP),
    switchDown: s(SWITCH_DOWN),
    flag: FLAG.map(s),
    talkPrompt: s(TALK_PROMPT),
    npc: {
      pim: [s(PIM.idle)],
      flick: [s(PORTRAIT.flick)],
      moss: MOSS_SMALL.map(s),
      wren: WREN_SMALL.map(s),
    },
    portrait(who, mood) {
      const key = `${who}:${mood}`;
      let p = portraits.get(key);
      if (!p) {
        p = makeSprite(portraitVariant(who, mood));
        portraits.set(key, p);
      }
      return p;
    },
  };
}
