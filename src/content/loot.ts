// Wild loot: besides its own drops, any wild monster may drop a gem, a rune,
// an artifact or a forged piece of gear — but never above its own level.
// Herbs, fish, ore and wood are never dropped: they are gathered. The chance grows with Ripper (2 × √Ripper %).

import { ITEMS, type ItemDef, type ItemKey } from "./items";
import { SIZES } from "./jewels";

export const LOOT = {
  /** What kind of thing drops (weights): forged gear, or gems/runes/artifacts. */
  gearWeight: 40,
  artifactWeight: 60,
  /** Level of a plain item = this × √price (gems and worn artifacts have their own level). */
  levelPerRootPrice: 2.5,
  /** Gear power per level (a piece of level L has power about L × this). */
  gearPowerPerLevel: 5,
  /** Most finds (nearShare %) come from things at most nearLevels below the monster's level, so strong monsters rarely drop trinkets. */
  nearLevels: 15,
  nearShare: 75,
};

/** Never dropped at random: scrolls have their own rule; trophies and boss prizes stay special. */
const NEVER: ItemKey[] = ["victors_laurel", "champion_hide", "champions_horn", "hunters_trophy", "adamant_ingot", "old_boot"];

/** The level of an item: a monster drops it only from this level up. */
export function itemLevel(key: ItemKey): number {
  const def = ITEMS[key] as ItemDef;
  if (def.gem) return SIZES[def.gem.size].level;
  if (def.wear) return def.wear.level;
  return Math.max(1, Math.round(LOOT.levelPerRootPrice * Math.sqrt(def.price)));
}

/** Items that can drop at random: gems, runes, shards and worn artifacts (plus the rune stone). */
export const LOOT_ARTIFACTS = (Object.keys(ITEMS) as ItemKey[]).filter(
  (k) => !NEVER.includes(k) && ((ITEMS[k] as ItemDef).group === "artifact" || k === "rune_stone"),
);

/** Chance (%) of a random find after a wild kill: 2 × √Ripper (20% at 100, about 35% at 300). */
export const lootChance = (ripper: number) => Math.round(2 * Math.sqrt(Math.max(0, ripper)) * 100) / 100;
