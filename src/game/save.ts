import type { LevelId } from './levels/types';
import type { ExitKind } from './world/world';

export interface SaveData {
  version: 1;
  /** Exits found per level. */
  cleared: Partial<Record<LevelId, Partial<Record<ExitKind, true>>>>;
  /** Collected starfruit ids. */
  berries: string[];
  coins: number;
  deaths: number;
  /** Total play time in seconds. */
  time: number;
  switchOn: boolean;
  /** One-off story flags (dialogues seen, NPCs talked to). */
  flags: string[];
  /** Map node the player stands on. */
  node: string;
  /** Map paths whose reveal animation has played. */
  revealed: string[];
  finished: boolean;
}

export function newSave(): SaveData {
  return {
    version: 1,
    cleared: {},
    berries: [],
    coins: 0,
    deaths: 0,
    time: 0,
    switchOn: false,
    flags: [],
    node: 'camp',
    revealed: [],
    finished: false,
  };
}

export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = 'pebble-peak-save';

/** Loads and stores the single save slot. Survives missing/blocked storage. */
export class SaveStore {
  constructor(private readonly storage: Storage | null) {}

  load(): SaveData | null {
    try {
      const raw = this.storage?.getItem(KEY);
      if (!raw) return null;
      return migrate(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  save(data: SaveData): void {
    try {
      this.storage?.setItem(KEY, JSON.stringify(data));
    } catch {
      // Storage full or disabled: the game still works, it just won't persist.
    }
  }

  clear(): void {
    try {
      this.storage?.removeItem(KEY);
    } catch {
      // ignore
    }
  }
}

/** Fills in fields missing from older or hand-edited saves. */
export function migrate(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = { ...newSave(), ...(raw as Partial<SaveData>) };
  if (data.version !== 1) return null;
  return data;
}

export function hasExit(save: SaveData, level: LevelId, exit: ExitKind): boolean {
  return save.cleared[level]?.[exit] === true;
}

export function isCleared(save: SaveData, level: LevelId): boolean {
  const c = save.cleared[level];
  return !!c && (c.normal === true || c.secret === true);
}

/** Records the result of a finished level attempt. */
export function recordClear(
  save: SaveData,
  level: LevelId,
  exit: ExitKind,
  result: { berries: Iterable<string>; coins: number; deaths: number },
): void {
  const c = (save.cleared[level] ??= {});
  c[exit] = true;
  applyAttempt(save, result);
}

/** Records coins/deaths/berries of an attempt, finished or not. */
export function applyAttempt(save: SaveData, result: { berries: Iterable<string>; coins: number; deaths: number }): void {
  for (const id of result.berries) if (!save.berries.includes(id)) save.berries.push(id);
  save.coins += result.coins;
  save.deaths += result.deaths;
}
