// Gathering rules. Pure functions; randomness comes in through `rng`.

import { GATHERING, ORES } from "@/content/gathering";
import type { ItemKey } from "@/content/items";
import type { Rng } from "./combat";

/** Chance (%) of a new skill point after a successful dig: 100 / skill. */
export function skillUpChance(skill: number, max: number = GATHERING.maxSkill) {
  return skill >= max ? 0 : 100 / Math.max(1, skill);
}

/** Experience for reaching `newSkill`. */
export function skillUpXp(newSkill: number) {
  return newSkill * GATHERING.xpPerSkillPoint;
}

export type DigResult = { found: boolean; skillUp: boolean };

/** Gold diggings: a random nugget from 0 to skill gold (0 is an empty dig). `grow`: the own skill, for the skill-up chance (worn bonuses only help the find). */
export function prospect(skill: number, rng: Rng, grow = skill): DigResult & { gold: number } {
  const gold = rng.int(0, Math.max(1, skill));
  const found = gold > 0;
  return { found, gold, skillUp: found && rng.chance(skillUpChance(grow)) };
}

/** Chance (%) that ore mining succeeds. */
export function mineChance(skill: number) {
  if (skill >= GATHERING.sureFromSkill) return 100;
  return Math.min(GATHERING.mineChanceCap, skill);
}

/** Ore mine: maybe a piece of ore; rarer ores need more skill. */
export function mineOre(skill: number, rng: Rng, table: typeof ORES = ORES, grow = skill): DigResult & { ore: ItemKey | null } {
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
  return { found: true, ore, skillUp: rng.chance(skillUpChance(grow)) };
}
