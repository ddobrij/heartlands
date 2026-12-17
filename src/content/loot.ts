// Wild loot: besides its own drops, any wild monster may drop a gem, a rune,
// an artifact or a forged piece of gear — but never above its own level.
// Herbs, fish, ore and wood are never dropped: they are gathered. The chance grows with Ripper (√Ripper %, as in the old game).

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
};

/** Never dropped at random: scrolls have their own rule; trophies and boss prizes stay special. */
const NEVER: ItemKey[] = ["victors_laurel", "champion_hide", "champions_horn", "star_of_heaven", "heartstone", "ring_of_fair_balance", "hunters_trophy", "adamant_ingot", "old_boot"];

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

/** Chance (%) of a random find after a wild kill: √Ripper (10% at 100, about 17% at 300). */
export const lootChance = (ripper: number) => Math.round(Math.sqrt(Math.max(0, ripper)) * 100) / 100;
