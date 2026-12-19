// The bag: how many places it has. Every piece of every thing (one herb, one ore,
// one pelt…) takes one place (arrows take none), and so does every piece of gear you do not wear.
// Change balance here, not in the logic.

import { STARTING_STATS } from "@/content/character";

export const BAG = {
  /** A hero without a class. */
  commoner: 50,
  /** A hero with a class (Druid, Mage, …). */
  classed: 100,
  /** A hero with a mastery (Lich, Pathfinder, …). */
  mastery: 200,
  /** Every point of max stamina the hero raised above the starting one (with stat points, not gear) adds this many places. */
  perStamina: 1,
  /** From this many free places down, the warning under the stats counts them: 10, 9, 8… */
  warnAt: 10,
};

/** Things that take no place in the bag: arrows ride in the quiver. */
export const NO_PLACE: readonly string[] = ["arrow"];
export const takesPlace = (item: string) => !NO_PLACE.includes(item);

/** Places the raised stamina adds: max stamina without worn gear, minus the starting one. */
export function staminaPlaces(c: { maxStamina: number; staminaBonus: number }) {
  return Math.max(0, c.maxStamina - c.staminaBonus - STARTING_STATS.maxStamina) * BAG.perStamina;
}

export function bagSize(c: { heroClass: string | null; mastery: string | null; maxStamina: number; staminaBonus: number }) {
  return (c.mastery ? BAG.mastery : c.heroClass ? BAG.classed : BAG.commoner) + staminaPlaces(c);
}
