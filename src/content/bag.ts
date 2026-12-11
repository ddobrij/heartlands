// The bag: how many places it has. Every stack of things (herbs, ores, pelts…)
// takes one place, and so does every piece of gear you do not wear.
// Change balance here, not in the logic.

export const BAG = {
  /** A hero without a class. */
  commoner: 50,
  /** A hero with a class (Druid, Mage, …). */
  classed: 100,
  /** A hero with a mastery (Lich, Pathfinder, …). */
  mastery: 150,
};

export function bagSize(c: { heroClass: string | null; mastery: string | null }) {
  return c.mastery ? BAG.mastery : c.heroClass ? BAG.classed : BAG.commoner;
}
