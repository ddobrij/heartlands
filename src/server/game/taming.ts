// Taming rules. Pure functions, easy to test.

import { MONSTERS, CITY_MONSTERS, type MonsterDef, type MonsterKey } from "@/content/monsters";
import { COMPANION, TAMING, isCompanion } from "@/content/taming";

export function tameChance(skill: number, monster: MonsterKey) {
  const raw = (skill * TAMING.chanceFactor) / MONSTERS[monster].level / (isCompanion(monster) ? COMPANION.tameDivider : 1);
  return Math.round(Math.min(TAMING.maxChance, Math.max(TAMING.minChance, raw)));
}

/** Only wild monsters can be tamed; city animals and trial foes cannot. */
export function canTame(monster: MonsterKey) {
  return !CITY_MONSTERS.includes(monster) && !(MONSTERS[monster] as MonsterDef).trial;
}

/** When a freshly tamed pet leaves its owner. */
export function petLeavesAt(skill: number, now: Date, monster?: string) {
  if (monster && isCompanion(monster)) return new Date(now.getTime() + COMPANION.hours * 3_600_000);
  const minutes = TAMING.serviceMinutes + skill * TAMING.serviceMinutesPerSkill;
  return new Date(now.getTime() + minutes * 60_000);
}

/** Is this pet still with its owner? */
export function activePet(pet: string | null, petUntil: Date | null, now: Date): MonsterKey | null {
  if (!pet || !petUntil || petUntil <= now || !Object.hasOwn(MONSTERS, pet)) return null;
  return pet as MonsterKey;
}
