// Gathering rules. Pure functions; randomness comes in through `rng`.

import { GATHERING, ORES } from "@/content/gathering";
import type { ItemKey } from "@/content/items";
import type { Rng } from "./combat";

/** Chance (%) of a new skill point after a successful dig: 100 / skill. */
export function skillUpChance(skill: number) {
  return skill >= GATHERING.maxSkill ? 0 : 100 / Math.max(1, skill);
}

/** Experience for reaching `newSkill`. */
export function skillUpXp(newSkill: number) {
  return newSkill * GATHERING.xpPerSkillPoint;
}

export type DigResult = { found: boolean; skillUp: boolean };

/** Chance (%) that a dig at the gold diggings finds nothing: lower with more skill. */
export function emptyDigChance(skill: number) {
  return Math.max(GATHERING.zeroMin, GATHERING.zeroStart - skill / GATHERING.zeroSkillDivisor);
}

/** Gold diggings: nothing, or a random nugget from 1 to 100 gold. */
export function prospect(skill: number, rng: Rng): DigResult & { gold: number } {
  const gold = rng.chance(emptyDigChance(skill)) ? 0 : rng.int(1, GATHERING.goldMax);
  const found = gold > 0;
  return { found, gold, skillUp: found && rng.chance(skillUpChance(skill)) };
}

/** Chance (%) that ore mining succeeds. */
export function mineChance(skill: number) {
  return Math.min(GATHERING.mineChanceMax, GATHERING.mineChanceBase + skill);
}

/** Ore mine: maybe a piece of ore; rarer ores need more skill. */
export function mineOre(skill: number, rng: Rng, table: typeof ORES = ORES): DigResult & { ore: ItemKey | null } {
  if (!rng.chance(mineChance(skill))) return { found: false, ore: null, skillUp: false };
  const open = table.filter((o) => skill >= o.minSkill);
  const total = open.reduce((sum, o) => sum + o.weight, 0);
  let roll = rng.int(1, total);
  let ore = open[0].item;
  for (const o of open) {
    if (roll <= o.weight) {
      ore = o.item;
      break;
    }
    roll -= o.weight;
  }
  return { found: true, ore, skillUp: rng.chance(skillUpChance(skill)) };
}
