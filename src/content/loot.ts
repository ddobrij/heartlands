// Wild loot: besides its own drops, any wild monster may drop a gem, a rune,
// an artifact or a forged piece of gear — but never above its own level.
// Herbs, fish, ore and wood are never dropped: they are gathered. The chance grows with Ripper (√Ripper %, as in the old game).

import { ITEMS, type ItemDef, type ItemKey } from "./items";
import { SIZES, type Bonus } from "./jewels";
import type { GearKind } from "./smithing";

export const LOOT = {
  /** What kind of thing drops (weights): forged gear, or gems/runes/artifacts. */
  gearWeight: 40,
  artifactWeight: 60,
  /** Found gear of level L has power L × this (a level-50 monster gives 250 at most): half of what the forge and the tanner give for that level. */
  gearPowerPerLevel: 5,
  /** Level of a plain item = this × √price (gems and worn artifacts have their own level). */
  levelPerRootPrice: 2.5,
  /** Carved runes drop from this level up, whatever the pawnshop pays for them. */
  runeLevel: 14,
  /** City street animals: the same √Ripper chance, but this much (%) higher, and only artifacts, gems and runes (no gear). */
  cityBonusPercent: 40,
};

/** Rare named gear with worn bonuses: a lucky find like an artifact, from wild monsters of its level up. */
export const RARE_GEAR: Record<string, { kind: GearKind; name: string; power: number; level: number; durability: number; bonus: Bonus }> = {
  gnomes_pickaxe: { kind: "weapon", name: "Gnome's Pickaxe", power: 11, level: 50, durability: 1360, bonus: { mining: 11, delving: 11 } },
};

/** Is this gear name one of the rare drops (so not one of a kind)? */
export const isRareGearName = (name: string) => Object.values(RARE_GEAR).some((g) => g.name === name);

/** Never dropped at random: scrolls have their own rule; trophies and boss prizes stay special. */
const NEVER: ItemKey[] = ["victors_laurel", "champion_hide", "champions_horn", "star_of_heaven", "heartstone", "ring_of_fair_balance", "hunters_trophy", "adamant_ingot", "old_boot"];

/** The level of an item: a monster drops it only from this level up. */
export function itemLevel(key: ItemKey): number {
  const def = ITEMS[key] as ItemDef;
  if (def.gem) return SIZES[def.gem.size].level;
  if (def.wear) return def.wear.level;
  if (key.startsWith("rune_") && key !== "rune_stone") return LOOT.runeLevel;
  return Math.max(1, Math.round(LOOT.levelPerRootPrice * Math.sqrt(def.price)));
}

/** Items that can drop at random: gems, runes, shards and worn artifacts (plus the rune stone). */
export const LOOT_ARTIFACTS = (Object.keys(ITEMS) as ItemKey[]).filter(
  (k) => !NEVER.includes(k) && ((ITEMS[k] as ItemDef).group === "artifact" || k === "rune_stone"),
);

/** Chance (%) of a random find after a wild kill: √Ripper (10% at 100, about 17% at 300). */
export const lootChance = (ripper: number) => Math.round(Math.sqrt(Math.max(0, ripper)) * 100) / 100;

/** Chance (%) of an artifact from a city street animal: √Ripper + 40% of it. */
export const cityLootChance = (ripper: number) => Math.round(lootChance(ripper) * (100 + LOOT.cityBonusPercent)) / 100;
