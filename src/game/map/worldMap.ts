import type { LevelId } from '../levels/types';
import { hasExit, type SaveData } from '../save';
import type { ExitKind } from '../world/world';

export type NodeKind = 'camp' | 'level';

export interface MapNode {
  id: string;
  x: number;
  y: number;
  kind: NodeKind;
  level?: LevelId;
  /** Shown in red: this level hides a second exit. */
  secretExit?: boolean;
}

export interface MapPath {
  id: string;
  from: string;
  to: string;
  /** Waypoints including both endpoints, in screen pixels. */
  points: readonly (readonly [number, number])[];
  /** Exit that opens this path; null = always open. */
  unlock: { level: LevelId; exit: ExitKind } | null;
}

/** The whole overworld: one tiny island with one tiny mountain. */
export const NODES: readonly MapNode[] = [
  { id: 'camp', x: 58, y: 148, kind: 'camp' },
  { id: 'meadow', x: 108, y: 138, kind: 'level', level: 'meadow' },
  { id: 'cliffs', x: 150, y: 110, kind: 'level', level: 'cliffs', secretExit: true },
  { id: 'grotto', x: 100, y: 84, kind: 'level', level: 'grotto' },
  { id: 'ridge', x: 206, y: 88, kind: 'level', level: 'ridge' },
  { id: 'summit', x: 164, y: 46, kind: 'level', level: 'summit' },
];

export const PATHS: readonly MapPath[] = [
  { id: 'camp-meadow', from: 'camp', to: 'meadow', points: [[58, 148], [84, 148], [108, 138]], unlock: null },
  { id: 'meadow-cliffs', from: 'meadow', to: 'cliffs', points: [[108, 138], [132, 132], [150, 110]], unlock: { level: 'meadow', exit: 'normal' } },
  { id: 'cliffs-ridge', from: 'cliffs', to: 'ridge', points: [[150, 110], [182, 106], [206, 88]], unlock: { level: 'cliffs', exit: 'normal' } },
  { id: 'cliffs-grotto', from: 'cliffs', to: 'grotto', points: [[150, 110], [124, 102], [100, 84]], unlock: { level: 'cliffs', exit: 'secret' } },
  { id: 'grotto-ridge', from: 'grotto', to: 'ridge', points: [[100, 84], [130, 74], [176, 72], [206, 88]], unlock: { level: 'grotto', exit: 'normal' } },
  { id: 'ridge-summit', from: 'ridge', to: 'summit', points: [[206, 88], [200, 64], [164, 46]], unlock: { level: 'ridge', exit: 'normal' } },
];

export function nodeById(id: string): MapNode {
  const n = NODES.find((node) => node.id === id);
  if (!n) throw new Error(`Unknown map node ${id}`);
  return n;
}

export function isPathOpen(path: MapPath, save: SaveData): boolean {
  return path.unlock === null || hasExit(save, path.unlock.level, path.unlock.exit);
}

/** Open paths touching a node, each oriented to start at that node. */
export function pathsFrom(nodeId: string, save: SaveData): { path: MapPath; points: (readonly [number, number])[]; to: string }[] {
  const out: { path: MapPath; points: (readonly [number, number])[]; to: string }[] = [];
  for (const path of PATHS) {
    if (!isPathOpen(path, save)) continue;
    if (path.from === nodeId) out.push({ path, points: [...path.points], to: path.to });
    else if (path.to === nodeId) out.push({ path, points: [...path.points].reverse(), to: path.from });
  }
  return out;
}

/** Picks the open path whose first leg points most closely in direction (dx, dy). */
export function pickPath(nodeId: string, dx: number, dy: number, save: SaveData) {
  let best: ReturnType<typeof pathsFrom>[number] | null = null;
  let bestDot = 0.3;
  for (const option of pathsFrom(nodeId, save)) {
    const [x0, y0] = option.points[0];
    const [x1, y1] = option.points[1];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const dot = ((x1 - x0) * dx + (y1 - y0) * dy) / (len * Math.hypot(dx, dy));
    if (dot > bestDot) {
      bestDot = dot;
      best = option;
    }
  }
  return best;
}

/** Paths that are open but whose reveal animation has not played yet. */
export function unrevealedPaths(save: SaveData): MapPath[] {
  return PATHS.filter((p) => p.unlock !== null && isPathOpen(p, save) && !save.revealed.includes(p.id));
}
