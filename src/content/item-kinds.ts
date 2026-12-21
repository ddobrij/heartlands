// What kind of thing an item is, for the filters in the bag, bank, house, market and parcels.

import { ITEMS, type ItemDef } from "./items";
import { CATCH } from "./nature";

export type ItemKind = "gear" | "herb" | "poison" | "fish" | "ore" | "wood" | "nut" | "pelt" | "gem" | "rune" | "jewel" | "scroll" | "potion" | "other";

/** In the order the filter shows them. */
export const KIND_LABEL: [ItemKind, string][] = [
  ["gear", "Gear"],
  ["herb", "Herbs"],
  ["poison", "Poisons"],
  ["fish", "Catch"],
  ["ore", "Ore"],
  ["wood", "Wood"],
  ["nut", "Nuts"],
  ["pelt", "Pelts"],
  ["gem", "Gems"],
  ["rune", "Runes"],
  ["jewel", "Rings and amulets"],
  ["scroll", "Scrolls"],
  ["potion", "Potions"],
  ["other", "Other"],
];

const FISH = new Set<string>(CATCH.map((c) => c.item));

/** Lists that mix gear with items give gear pieces this key. */
export const GEAR_KEY = "@gear";
/** Lists that mix elixirs (they have no item key) with items: an elixir, a poison vial. */
export const ELIXIR_KEY = "@elixir";
export const VIAL_KEY = "@vial";

export function itemKind(key: string): ItemKind {
  if (key === GEAR_KEY) return "gear";
  if (key === ELIXIR_KEY) return "potion";
  if (key === VIAL_KEY) return "poison";
  const def = (ITEMS as Record<string, ItemDef>)[key];
  if (!def) return "other";
  if (key === "rune_stone" || key.startsWith("rune_")) return "rune";
  // Shards are crystals even when worn (luck and knowledge go on as an amulet); so are the stones, boulders and rocks they grow into.
  if (def.gem || key.startsWith("shard_of_") || /^(stone|boulder|rock)_of_(knowledge|luck)$/.test(key) || key === "crystal_shard" || key === "tiny_aquamarine") return "gem";
  if (def.wear) return "jewel";
  if (def.group === "scroll") return "scroll";
  if (def.group === "potion") return "potion";
  if (FISH.has(key) || key === "catfish") return "fish";
  if (def.herb?.kind === "poison") return "poison";
  if (def.herb) return "herb";
  if (def.metal) return "ore";
  if (def.nut) return "nut";
  if (def.wood) return "wood";
  if (def.hide) return "pelt";
  return "other";
}
