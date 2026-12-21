import type { CharacterView } from "@/server/game/character-view";

/** Skills that rings, bracelets and amulets of the trades raise while worn (as wornSkill on the server). */
const WORN_SKILLS = ["prospecting", "mining", "delving", "herbalism", "woodcutting", "fishing", "alchemy"] as const;
type WornSkill = (typeof WORN_SKILLS)[number];

const isWornSkill = (key: string): key is WornSkill => (WORN_SKILLS as readonly string[]).includes(key);

type Hero = Pick<CharacterView, "gearBonus" | "skills">;

/** A skill as it counts now (outside a fight, so without auras), as the server counts it:
 *  trade skills get the points of worn things; Hunting counts its % higher (as on a step);
 *  Ripper gets the points and then its % (as when loot drops). */
export function skillNow(c: Hero, key: keyof CharacterView["skills"]) {
  const own = c.skills[key];
  const g = c.gearBonus;
  if (isWornSkill(key)) return own + Math.max(0, g[key] ?? 0);
  if (key === "hunting") return Math.round(own * (1 + Math.max(0, g.hunting ?? 0) / 100));
  if (key === "ripper") return Math.round((own + Math.max(0, g.ripper ?? 0)) * (1 + Math.max(0, g.ripperPct ?? 0) / 100));
  return own;
}

/** What worn things add to this skill now (0 when nothing does). */
export function skillGear(c: Hero, key: keyof CharacterView["skills"]) {
  return skillNow(c, key) - c.skills[key];
}

/** "14 (10 +4)" when something worn adds to it, else just "10". */
export function skillText(c: Hero, key: keyof CharacterView["skills"]) {
  const gear = skillGear(c, key);
  return gear > 0 ? `${skillNow(c, key)} (${c.skills[key]} +${gear})` : `${c.skills[key]}`;
}
