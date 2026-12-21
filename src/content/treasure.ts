// Treasure hunting: dig on any open tile of the world map. Change balance here.

import type { ItemKey } from "./items";
import type { CityKey } from "./world";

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

/**
 * Treasure maps at the cartographers (owner's word, 22.12.2026). Each city has one map for
 * sale; after a sale the next comes at a random moment within `restockHours`. Only the buyer
 * can dig the treasure up, on a tile `minSteps`–`maxSteps` from the city, within `days`.
 * Inside: gold from `goldMin` to `goldMax` × the map's price and one thing, from the
 * city's metals (`metalChance` %) or its specials. Nothing above level 50, and never the
 * one-of-a-kind artifacts (Heartstone, Star of Heaven, Ring of Fair Balance).
 */
export const TREASURE_MAP = {
  restockHours: 24,
  days: 3,
  minSteps: 5,
  maxSteps: 20,
  goldMin: 0.5,
  goldMax: 2,
  metalChance: 80,
};

const BRONZE_IRON: ItemKey[] = [
  "bronze_amulet_of_the_stag", "bronze_amulet_of_the_wolf", "bronze_bracelet_of_the_fox", "bronze_bracelet_of_the_viper", "bronze_ring_of_the_doe",
  "iron_amulet_of_the_lion", "iron_amulet_of_the_viper", "iron_bracelet_of_the_hedgehog", "iron_ring_of_the_bear", "iron_ring_of_the_stag",
];
const SILVER_JADE: ItemKey[] = [
  "silver_amulet_of_the_tortoise", "silver_bracelet_of_the_bear", "silver_bracelet_of_the_fox", "silver_ring_of_the_lion", "silver_ring_of_the_owl",
  "jade_amulet_of_the_fox", "jade_amulet_of_the_viper", "jade_bracelet_of_the_doe", "jade_bracelet_of_the_owl", "jade_ring_of_the_wolf",
];
const GOLD_CORAL: ItemKey[] = [
  "golden_amulet_of_the_doe", "golden_amulet_of_the_hedgehog", "golden_bracelet_of_the_stag", "golden_ring_of_the_lion", "golden_ring_of_the_viper",
  "coral_amulet_of_the_bear", "coral_bracelet_of_the_lion", "coral_bracelet_of_the_owl", "coral_ring_of_the_hedgehog", "coral_ring_of_the_tortoise",
];
const AMBER_MOON: ItemKey[] = [
  "amber_amulet_of_the_doe", "amber_amulet_of_the_owl", "amber_bracelet_of_the_tortoise", "amber_bracelet_of_the_wolf", "amber_ring_of_the_fox",
  "moonstone_amulet_of_the_stag", "moonstone_amulet_of_the_wolf", "moonstone_bracelet_of_the_viper", "moonstone_ring_of_the_doe", "moonstone_ring_of_the_hedgehog",
];
const RUNIC: ItemKey[] = ["runic_amulet_of_the_lion", "runic_bracelet_of_the_hedgehog", "runic_bracelet_of_the_tortoise", "runic_ring_of_the_bear", "runic_ring_of_the_stag"];
const DRAGONBONE: ItemKey[] = ["dragonbone_amulet_of_the_tortoise", "dragonbone_amulet_of_the_wolf", "dragonbone_bracelet_of_the_bear", "dragonbone_bracelet_of_the_fox", "dragonbone_ring_of_the_owl"];
const STARGLASS: ItemKey[] = ["starglass_amulet_of_the_fox", "starglass_amulet_of_the_viper", "starglass_bracelet_of_the_doe", "starglass_ring_of_the_stag", "starglass_ring_of_the_wolf"];
const SUNFIRE: ItemKey[] = ["sunfire_amulet_of_the_hedgehog", "sunfire_bracelet_of_the_bear", "sunfire_bracelet_of_the_stag", "sunfire_ring_of_the_lion", "sunfire_ring_of_the_viper"];
const GREAT_GEMS: ItemKey[] = [
  "great_diamond", "great_ruby", "great_emerald", "great_sapphire", "great_topaz", "great_amethyst",
  "great_opal", "great_chrysolite", "great_jet", "great_obsidian", "great_jasper", "river_pearl",
];
const FIGHTERS_41: ItemKey[] = ["heart_of_a_phoenix", "champions_horn", "lotus_charm"];

/** Per city: the map's price and what its treasure may hold. */
export const TREASURE_MAPS: Record<CityKey, { price: number; metals: ItemKey[]; specials: ItemKey[] }> = {
  hearthmere: { price: 200, metals: BRONZE_IRON, specials: ["shard_of_luck", "shard_of_knowledge", "lucky_penny"] },
  elmswatch: { price: 500, metals: SILVER_JADE, specials: ["panners_ring", "deepvein_ring", "meadow_ring", "gemlantern_ring", "village_healer_ring"] },
  greyhollow: { price: 1_300, metals: GOLD_CORAL, specials: ["stone_of_luck", "stone_of_knowledge", "clover_charm"] },
  saltmarch: {
    price: 2_600,
    metals: AMBER_MOON,
    specials: ["panners_bracelet", "deepvein_bracelet", "meadow_bracelet", "gemlantern_bracelet", "riverwood_ring", "hunters_trophy", "crystal_of_creation"],
  },
  thornvale: { price: 4_500, metals: RUNIC, specials: ["fortunes_finch", "heart_of_an_angel", "heart_of_a_unicorn", "heart_of_a_seraph", "wandering_healer_ring"] },
  emberfall: { price: 7_500, metals: DRAGONBONE, specials: FIGHTERS_41 },
  anvilhold: { price: 7_500, metals: DRAGONBONE, specials: FIGHTERS_41 },
  frostgate: {
    price: 11_500,
    metals: STARGLASS,
    specials: [
      "heart_of_a_dragon", "dragon_paw", "dragon_tongue", "wyrmheart_bracelet", "boulder_of_luck", "boulder_of_knowledge",
      "panners_amulet", "deepvein_amulet", "meadow_amulet", "gemlantern_amulet",
    ],
  },
  ironreach: {
    price: 17_000,
    metals: SUNFIRE,
    specials: ["soul_of_an_angel", "soul_of_a_unicorn", "soul_of_a_seraph", "soul_of_a_phoenix", "soul_of_a_dragon", "soul_of_a_demon", "starsteel_band", ...GREAT_GEMS],
  },
  duskmoor: { price: 19_000, metals: SUNFIRE, specials: ["rock_of_luck", "rock_of_knowledge", "lucky_sevens", ...GREAT_GEMS] },
};
