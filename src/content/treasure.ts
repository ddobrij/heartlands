// Treasure hunting: dig on any open tile of the world map. Change balance here.

import type { ItemKey } from "./items";

export const TREASURE = {
  /** Stamina for one dig. The pause between digs is shared with the mines. */
  staminaCost: 3,
  /** Chance (%) to find anything: base + skill × perSkill, at most max. */
  findBase: 10,
  findPerSkill: 0.5,
  findMax: 60,
  /** A find is gold from 1 to 3 + skill / 5 ... */
  goldPerFiveSkill: 1,
  /** ... or, with this chance (%), a buried thing instead. */
  thingChance: 8,
  things: ["rune_stone", "copper_trinket", "bronze_bracelet", "bone_amulet", "tiny_ruby"] as ItemKey[],
};
