import type { CharacterView } from "@/server/game/character-view";

/** Skills that rings, bracelets and amulets of the trades raise while worn (as wornSkill on the server). */
const WORN_SKILLS = ["prospecting", "mining", "delving", "herbalism", "woodcutting", "fishing", "alchemy"] as const;
type WornSkill = (typeof WORN_SKILLS)[number];

const isWornSkill = (key: string): key is WornSkill => (WORN_SKILLS as readonly string[]).includes(key);

/** What worn things add to this skill now (0 for skills they cannot raise). */
export function skillGear(c: Pick<CharacterView, "gearBonus">, key: string) {
  return isWornSkill(key) ? Math.max(0, c.gearBonus[key] ?? 0) : 0;
}

/** A skill as it counts now: the hero's own points plus what is worn. */
export function skillNow(c: Pick<CharacterView, "gearBonus" | "skills">, key: keyof CharacterView["skills"]) {
  return c.skills[key] + skillGear(c, key);
}

/** "14 (10 +4)" when something worn adds to it, else just "10". */
export function skillText(c: Pick<CharacterView, "gearBonus" | "skills">, key: keyof CharacterView["skills"]) {
  const gear = skillGear(c, key);
  return gear > 0 ? `${c.skills[key] + gear} (${c.skills[key]} +${gear})` : `${c.skills[key]}`;
}
