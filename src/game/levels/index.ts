import { CLIFFS } from './cliffs';
import { GROTTO } from './grotto';
import { MEADOW } from './meadow';
import { RIDGE } from './ridge';
import { SUMMIT } from './summit';
import type { LevelDef, LevelId } from './types';

export const LEVELS: Readonly<Record<LevelId, LevelDef>> = {
  meadow: MEADOW,
  cliffs: CLIFFS,
  grotto: GROTTO,
  ridge: RIDGE,
  summit: SUMMIT,
};

export const LEVEL_ORDER: readonly LevelId[] = ['meadow', 'cliffs', 'grotto', 'ridge', 'summit'];

/** Every starfruit id in a level, in map order. */
export function starfruitIds(level: LevelDef): string[] {
  const ids: string[] = [];
  level.rooms.forEach((room, index) => {
    room.map.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        if (row[rx] === '*') ids.push(`${level.id}:${index}:${rx}:${ry}`);
      }
    });
  });
  return ids;
}

export const TOTAL_STARFRUIT = LEVEL_ORDER.reduce((n, id) => n + starfruitIds(LEVELS[id]).length, 0);
