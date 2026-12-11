// Treasure hunting rules. Pure functions, easy to test.

import { TREASURE } from "@/content/treasure";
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
