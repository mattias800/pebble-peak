import { TILE } from '../constants';
import type { LevelDef, RoomDef } from '../levels/types';
import type { Rect } from '../../engine/math';
import { contains } from '../../engine/math';
import { EMPTY_CHARS, ENTITY_CHARS, type EntityKind, isSolidTile, Tile, TILE_CHARS, type TileId } from './tiles';

export interface Spawn {
  kind: EntityKind;
  /** Top-left of the tile, in level pixels. */
  x: number;
  y: number;
  /** Index among spawns of the same kind in this room (reading order). */
  order: number;
  /** Stable id for persistence, e.g. "cliffs:2:14:6". */
  id: string;
}

export interface RoomInfo {
  index: number;
  def: RoomDef;
  /** Bounds in level pixels. */
  rect: Rect;
  spawns: Spawn[];
  /** Candidate checkpoints (feet position, level pixels). */
  respawns: { x: number; y: number }[];
  /** Message texts for this room's `!` blocks, keyed by tile index. */
  messageAt: Map<number, string>;
}

/**
 * The tile grid of a whole level (all rooms merged into one bounding box)
 * plus per-room metadata. Pure data: no rendering or DOM access.
 */
export class LevelMap {
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  /** Pristine copy used to restore crumbled blocks. */
  private readonly original: Uint8Array;
  readonly rooms: RoomInfo[] = [];
  /** Whether outline blocks are solid. */
  switchOn = false;

  constructor(readonly def: LevelDef) {
    const minX = Math.min(...def.rooms.map((r) => r.x));
    const minY = Math.min(...def.rooms.map((r) => r.y));
    const maxX = Math.max(...def.rooms.map((r) => r.x + roomWidth(r)));
    const maxY = Math.max(...def.rooms.map((r) => r.y + r.map.length));
    this.width = maxX - minX;
    this.height = maxY - minY;
    this.tiles = new Uint8Array(this.width * this.height).fill(Tile.Void);

    def.rooms.forEach((room, index) => {
      const ox = room.x - minX;
      const oy = room.y - minY;
      const info: RoomInfo = {
        index,
        def: room,
        rect: { x: ox * TILE, y: oy * TILE, w: roomWidth(room) * TILE, h: room.map.length * TILE },
        spawns: [],
        respawns: [],
        messageAt: new Map(),
      };
      const kindCounts = new Map<EntityKind, number>();
      let messageIndex = 0;
      const rw = roomWidth(room);
      room.map.forEach((row, ry) => {
        // Short rows are padded with empty space.
        for (let rx = 0; rx < rw; rx++) {
          const ch = row[rx] ?? '.';
          const tx = ox + rx;
          const ty = oy + ry;
          const idx = ty * this.width + tx;
          const tile = TILE_CHARS[ch];
          if (tile !== undefined) {
            this.tiles[idx] = tile;
            if (tile === Tile.Message) {
              info.messageAt.set(idx, room.messages?.[messageIndex] ?? '...');
              messageIndex++;
            }
            continue;
          }
          this.tiles[idx] = Tile.Empty;
          if (EMPTY_CHARS.has(ch)) continue;
          const kind = (ENTITY_CHARS as Record<string, EntityKind>)[ch];
          if (!kind) throw new Error(`Level ${def.id} room ${index}: unknown map char '${ch}' at ${rx},${ry}`);
          const order = kindCounts.get(kind) ?? 0;
          kindCounts.set(kind, order + 1);
          const x = tx * TILE;
          const y = ty * TILE;
          if (kind === 'start' || kind === 'respawn') {
            info.respawns.push({ x: x + TILE / 2, y: y + TILE });
          }
          info.spawns.push({ kind, x, y, order, id: `${def.id}:${index}:${rx}:${ry}` });
        }
      });
      this.rooms.push(info);
    });

    this.openSkyAndPits();
    this.original = this.tiles.slice();
  }

  /**
   * Space outside every room is invisible wall, except straight above and
   * below a room so the player can jump above the top edge and fall into pits.
   */
  private openSkyAndPits(): void {
    for (const room of this.rooms) {
      const x0 = room.rect.x / TILE;
      const x1 = x0 + room.rect.w / TILE;
      const y0 = room.rect.y / TILE;
      const y1 = y0 + room.rect.h / TILE;
      for (let tx = x0; tx < x1; tx++) {
        for (let ty = y0 - 1; ty >= 0 && this.tiles[ty * this.width + tx] === Tile.Void; ty--) {
          if (this.roomAtTile(tx, ty)) break;
          this.tiles[ty * this.width + tx] = Tile.Empty;
        }
        for (let ty = y1; ty < this.height && this.tiles[ty * this.width + tx] === Tile.Void; ty++) {
          if (this.roomAtTile(tx, ty)) break;
          this.tiles[ty * this.width + tx] = Tile.Empty;
        }
      }
    }
  }

  private roomAtTile(tx: number, ty: number): RoomInfo | undefined {
    return this.roomAt(tx * TILE + 1, ty * TILE + 1);
  }

  get pixelWidth(): number {
    return this.width * TILE;
  }

  get pixelHeight(): number {
    return this.height * TILE;
  }

  /** Tile at tile coordinates. Outside the grid: walls to the sides, open above and below. */
  get(tx: number, ty: number): TileId {
    if (tx < 0 || tx >= this.width) return Tile.Void;
    if (ty < 0 || ty >= this.height) return Tile.Empty;
    return this.tiles[ty * this.width + tx] as TileId;
  }

  set(tx: number, ty: number, t: TileId): void {
    if (tx < 0 || tx >= this.width || ty < 0 || ty >= this.height) return;
    this.tiles[ty * this.width + tx] = t;
  }

  index(tx: number, ty: number): number {
    return ty * this.width + tx;
  }

  isSolid(tx: number, ty: number): boolean {
    return isSolidTile(this.get(tx, ty), this.switchOn);
  }

  /** Does the pixel rectangle overlap any solid tile? */
  rectSolid(x: number, y: number, w: number, h: number): boolean {
    const x0 = Math.floor(x / TILE);
    const y0 = Math.floor(y / TILE);
    const x1 = Math.floor((x + w - 1) / TILE);
    const y1 = Math.floor((y + h - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.isSolid(tx, ty)) return true;
      }
    }
    return false;
  }

  /** Is there a one-way platform whose top edge is exactly at pixel row `y`? */
  oneWayAt(x: number, w: number, y: number): boolean {
    if (y % TILE !== 0) return false;
    const ty = y / TILE;
    const x0 = Math.floor(x / TILE);
    const x1 = Math.floor((x + w - 1) / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (this.get(tx, ty) === Tile.OneWay) return true;
    }
    return false;
  }

  roomAt(px: number, py: number): RoomInfo | undefined {
    return this.rooms.find((r) => contains(r.rect, px, py));
  }

  /** Restores crumble blocks in a room (called when the room resets). */
  restoreCrumbles(room: RoomInfo): void {
    this.forRoomTiles(room, (idx) => {
      if (this.original[idx] === Tile.Crumble) this.tiles[idx] = Tile.Crumble;
    });
  }

  forRoomTiles(room: RoomInfo, fn: (idx: number, tx: number, ty: number) => void): void {
    const x0 = room.rect.x / TILE;
    const y0 = room.rect.y / TILE;
    const w = room.rect.w / TILE;
    const h = room.rect.h / TILE;
    for (let ty = y0; ty < y0 + h; ty++) {
      for (let tx = x0; tx < x0 + w; tx++) fn(ty * this.width + tx, tx, ty);
    }
  }

  wasCrumble(tx: number, ty: number): boolean {
    return this.original[ty * this.width + tx] === Tile.Crumble;
  }
}

export function roomWidth(room: RoomDef): number {
  return room.map.reduce((m, row) => Math.max(m, row.length), 0);
}
