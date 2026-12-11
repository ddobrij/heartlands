// Gear set bonuses: pure functions.

import { classBonus } from "@/content/classes";
import { SETS, SET_PIECES } from "@/content/sets";
import { SPECIAL } from "@/content/jewels";
import { emptyBonus, gemBonus } from "./jewels";

type Piece = { kind: string; equipped: boolean; signature?: string | null; gems?: string[] };

/** Worn signed pieces grouped by word; bonuses of sets with 2+ pieces. */
export function setBonus(gear: Piece[], heroClass: string | null = null) {
  const bonus = emptyBonus();
  let magic = 0;
  const count: Record<string, number> = {};
  for (const g of gear) if (g.equipped && g.signature && SETS[g.signature]) count[g.signature] = (count[g.signature] ?? 0) + 1;
  const active: { word: string; pieces: number; full: boolean; works: boolean }[] = [];
  for (const [word, pieces] of Object.entries(count)) {
    if (pieces < 2) continue;
    const set = SETS[word];
    const works = !set.cls || set.cls === heroClass;
    const full = pieces >= SET_PIECES;
    active.push({ word, pieces, full, works });
    if (!works) continue;
    const share = full ? 1 : 0.5;
    for (const [k, n] of Object.entries(set.bonus)) bonus[k as keyof typeof bonus] += Math.round((n ?? 0) * share);
    magic += Math.round((set.magic ?? 0) * share);
  }
  return { bonus, magic, active };
}

/** Magic power % from class, sets and Knowledge on worn gear together. */
export function heroMagic(c: { heroClass: string | null; mastery: string | null; gear?: Piece[] }) {
  const knowledge = gemBonus(c.gear ?? [], c).knowledge;
  return classBonus(c.heroClass, c.mastery).magic + setBonus(c.gear ?? [], c.heroClass).magic + Math.round(knowledge * SPECIAL.knowledgeMagic);
}

