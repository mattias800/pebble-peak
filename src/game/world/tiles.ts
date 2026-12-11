/** Tile ids stored in the level grid. */
export const Tile = {
  Empty: 0,
  /** Invisible solid that fills space between rooms. */
  Void: 1,
  Ground: 2,
  Stone: 3,
  OneWay: 4,
  SpikeUp: 5,
  SpikeDown: 6,
  SpikeLeft: 7,
  SpikeRight: 8,
  Prize: 9,
  PrizeUsed: 10,
  Message: 11,
  Crumble: 12,
  /** Dotted block: solid only once the big switch has been pressed. */
  Outline: 13,
  Ice: 14,
} as const;

export type TileId = (typeof Tile)[keyof typeof Tile];

/** Map characters that become tiles. Everything else is an entity or empty. */
export const TILE_CHARS: Readonly<Record<string, TileId>> = {
  '#': Tile.Ground,
  '=': Tile.Stone,
  '-': Tile.OneWay,
  '^': Tile.SpikeUp,
  v: Tile.SpikeDown,
  '<': Tile.SpikeLeft,
  '>': Tile.SpikeRight,
  '?': Tile.Prize,
  '!': Tile.Message,
  '%': Tile.Crumble,
  b: Tile.Outline,
  I: Tile.Ice,
};

/** Map characters that spawn entities. */
export const ENTITY_CHARS = {
  P: 'start',
  R: 'respawn',
  o: 'coin',
  '*': 'starfruit',
  d: 'crystal',
  s: 'spring',
  e: 'walker',
  f: 'flyer',
  x: 'spiny',
  G: 'goal',
  k: 'key',
  K: 'keyhole',
  S: 'switch',
  n: 'npc',
  t: 'trigger',
  Z: 'summit',
} as const;

export type EntityKind = (typeof ENTITY_CHARS)[keyof typeof ENTITY_CHARS];

export const EMPTY_CHARS = new Set(['.', ' ']);

export function isSolidTile(t: number, switchOn: boolean): boolean {
  switch (t) {
    case Tile.Void:
    case Tile.Ground:
    case Tile.Stone:
    case Tile.Prize:
    case Tile.PrizeUsed:
    case Tile.Message:
    case Tile.Crumble:
    case Tile.Ice:
      return true;
    case Tile.Outline:
      return switchOn;
    default:
      return false;
  }
}

export function isSpike(t: number): boolean {
  return t >= Tile.SpikeUp && t <= Tile.SpikeRight;
}
