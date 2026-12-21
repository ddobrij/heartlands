// Treasure hunting rules. Pure functions, easy to test.

import { TREASURE, TREASURE_MAP, TREASURE_MAPS } from "@/content/treasure";
import { CITY_DEFS, WORLD_LIMIT, type CityKey } from "@/content/world";
import type { ItemKey } from "@/content/items";
import type { Rng } from "./combat";
import { skillUpChance } from "./gathering";

export function findChance(skill: number) {
  return Math.min(TREASURE.findMax, Math.round(TREASURE.findBase + skill * TREASURE.findPerSkill));
}

export type TreasureResult = { gold: number; item: ItemKey | null; skillUp: boolean };

/** One dig on an open tile. */
export function digTreasure(skill: number, rng: Rng): TreasureResult {
  // The skill grows only when you find something.
  if (!rng.chance(findChance(skill))) return { gold: 0, item: null, skillUp: false };
  const skillUp = rng.chance(skillUpChance(skill));
  if (rng.chance(TREASURE.thingChance)) {
    return { gold: 0, item: TREASURE.things[rng.int(0, TREASURE.things.length - 1)], skillUp };
  }
  return { gold: rng.int(1, 3 + Math.floor(skill / 5) * TREASURE.goldPerFiveSkill), item: null, skillUp };
}

/** A tile for a new treasure map: `minSteps`–`maxSteps` from the city, where `open(x, y)` says digging is allowed. */
export function treasureMapTile(city: CityKey, rng: Rng, open: (x: number, y: number) => boolean) {
  const c = CITY_DEFS[city];
  for (let tries = 0; tries < 200; tries++) {
    const far = rng.int(TREASURE_MAP.minSteps, TREASURE_MAP.maxSteps);
    // One side of the square ring is exactly `far` away, the other anywhere up to it.
    const along = rng.int(-far, far);
    const side = rng.int(0, 3);
    const dx = side === 0 ? far : side === 1 ? -far : along;
    const dy = side === 2 ? far : side === 3 ? -far : along;
    const x = c.x + dx;
    const y = c.y + dy;
    if (Math.abs(x) > WORLD_LIMIT || Math.abs(y) > WORLD_LIMIT) continue;
    if (open(x, y)) return { x, y };
  }
  return null;
}

/** What a treasure map's chest holds: gold from ½ to 2 × the map's price and one thing. */
export function openTreasure(city: CityKey, rng: Rng): { gold: number; item: ItemKey } {
  const def = TREASURE_MAPS[city];
  const gold = rng.int(Math.round(def.price * TREASURE_MAP.goldMin), Math.round(def.price * TREASURE_MAP.goldMax));
  const pool = rng.chance(TREASURE_MAP.metalChance) ? def.metals : def.specials;
  return { gold, item: pool[rng.int(0, pool.length - 1)] };
}
