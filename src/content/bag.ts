// The bag: how many places it has. Every piece of every thing (one herb, one ore,
// one pelt, one arrow…) takes one place, and so does every piece of gear you do not wear.
// Change balance here, not in the logic.

export const BAG = {
  /** A hero without a class. */
  commoner: 50,
  /** A hero with a class (Druid, Mage, …). */
  classed: 100,
  /** A hero with a mastery (Lich, Pathfinder, …): no bigger than a class's. */
  mastery: 100,
  /** "Fewer than this many places left": the warning under the stats. */
  warnBelow: 10,
};

export function bagSize(c: { heroClass: string | null; mastery: string | null }) {
  return c.mastery ? BAG.mastery : c.heroClass ? BAG.classed : BAG.commoner;
}
