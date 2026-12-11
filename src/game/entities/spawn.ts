import { TILE } from '../constants';
import type { Spawn } from '../world/levelMap';
import type { World } from '../world/world';
import { Flyer, Spiny, Walker } from './enemies';
import type { Entity } from './entity';
import { Coin, DashCrystal, Key, Starfruit } from './pickups';
import { BigSwitch, GoalGate, Keyhole, Npc, Spring, StoryTrigger, SummitFlag } from './props';

/**
 * Creates the entity for a map marker, or null if nothing should appear
 * (already-collected coins, carried items, markers that are only data).
 */
export function spawnEntity(s: Spawn, world: World, opts: { popping?: boolean } = {}): Entity | null {
  const room = world.map.roomAt(s.x + 1, s.y + 1);
  switch (s.kind) {
    case 'start':
    case 'respawn':
      return null;
    case 'coin':
      if (!opts.popping && world.collectedCoins.has(s.id)) return null;
      return new Coin(s.x, s.y, s.id, opts.popping);
    case 'starfruit':
      if (world.newBerries.has(s.id) || world.followers.some((f) => f.id === s.id)) return null;
      return new Starfruit(s.x, s.y, s.id, world.options.savedBerries.has(s.id));
    case 'key':
      if (world.keyUsed || world.followers.some((f) => f.id === s.id)) return null;
      return new Key(s.x, s.y, s.id);
    case 'crystal':
      return new DashCrystal(s.x, s.y);
    case 'spring':
      return new Spring(s.x, s.y);
    case 'walker':
      return new Walker(s.x, s.y);
    case 'spiny':
      return new Spiny(s.x, s.y);
    case 'flyer':
      return new Flyer(s.x, s.y);
    case 'goal':
      return new GoalGate(s.x, s.y);
    case 'keyhole':
      return new Keyhole(s.x, s.y);
    case 'switch':
      return new BigSwitch(s.x, s.y);
    case 'summit':
      return new SummitFlag(s.x, s.y);
    case 'npc': {
      const def = room?.def.npcs?.[s.order];
      if (!def) throw new Error(`Missing npc definition #${s.order} for ${s.id}`);
      return new Npc(s.x, s.y, def);
    }
    case 'trigger': {
      const id = room?.def.triggers?.[s.order];
      if (!id) throw new Error(`Missing trigger definition #${s.order} for ${s.id}`);
      if (!room) return null;
      return new StoryTrigger(s.x, id, room.rect.y, room.rect.h + TILE);
    }
  }
}
