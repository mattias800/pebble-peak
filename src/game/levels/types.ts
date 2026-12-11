import type { TrackName } from '../audio/music';

export type LevelId = 'meadow' | 'cliffs' | 'grotto' | 'ridge' | 'summit';

export type ThemeName = 'meadow' | 'cliffs' | 'grotto' | 'ridge' | 'summit';

export type CharacterId = 'pim' | 'flick' | 'moss' | 'wren';

export interface NpcDef {
  character: CharacterId;
  /** Dialogue id played when talking. */
  dialogue: string;
  /** Start the dialogue automatically the first time the player comes close. */
  auto?: boolean;
}

export interface FogDef {
  /** Pixels per second the fog rises. */
  speed: number;
  /** Seconds after entering the room before the fog starts to rise. */
  delay?: number;
}

/**
 * One screen-sized (or larger) room. Rooms are laid out in level space by
 * their tile position; walking off one room's edge into another triggers a
 * camera transition, and the nearest respawn point becomes the checkpoint.
 */
export interface RoomDef {
  /** Top-left position in level tiles. */
  x: number;
  y: number;
  /** ASCII map; see `tiles.ts` for the legend. All rows must be equally long. */
  map: readonly string[];
  /** Texts for `!` message blocks, in reading order (left-to-right, top-to-bottom). */
  messages?: readonly string[];
  /** NPCs for `n` markers, in reading order. */
  npcs?: readonly NpcDef[];
  /** Dialogue ids for `t` trigger columns, in reading order. */
  triggers?: readonly string[];
  /** Rising fog that kills on contact. */
  fog?: FogDef;
}

export interface LevelDef {
  id: LevelId;
  /** Shown on the map and the title card. */
  name: string;
  /** Small line under the title card. */
  subtitle: string;
  theme: ThemeName;
  music: TrackName;
  rooms: readonly RoomDef[];
  /** Dialogue played once when the level is entered for the first time. */
  intro?: string;
}
