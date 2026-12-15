// Gems, herbs, wood and fish: what the land gives. Our own names and numbers.

import type { ItemKey } from "./items";
import { CITY_DEFS } from "./world";

type GemFind = { item: ItemKey; minSkill: number; weight: number };

/** The great stones: only Dragon's Eye gives them, and only to a skilled delver. */
export const EYE_ONLY: GemFind[] = [
  { item: "small_obsidian", minSkill: 70, weight: 4 },
  { item: "small_diamond", minSkill: 70, weight: 4 },
  { item: "small_topaz", minSkill: 70, weight: 4 },
  { item: "small_opal", minSkill: 80, weight: 2 },
  { item: "small_sapphire", minSkill: 80, weight: 2 },
  { item: "medium_ruby", minSkill: 120, weight: 1 },
];

/** Every gem mine (Glimmerdeep, Crystal Hollow, Dragon's Eye) gives any of these, each as likely as the next. */
const ALL_GEMS: GemFind[] = (
  [
    "rune_stone",
    "lump_of_coal",
    "crystal_shard",
    "tiny_ruby",
    "tiny_emerald",
    "tiny_topaz",
    "tiny_obsidian",
    "tiny_diamond",
    "shard_of_life",
    "shard_of_magic",
    "shard_of_luck",
    "shard_of_knowledge",
    "tiny_opal",
    "tiny_amethyst",
    "tiny_jasper",
    "tiny_aquamarine",
    "small_ruby",
    "small_emerald",
    "tiny_sapphire",
    "tiny_chrysolite",
    "tiny_jet",
    "small_obsidian",
    "small_diamond",
    "small_topaz",
    "medium_ruby",
    "small_opal",
    "small_sapphire",
  ] as ItemKey[]
).map((item) => ({ item, minSkill: 0, weight: 1 }));
export const GEMS: GemFind[] = ALL_GEMS.filter((g) => !EYE_ONLY.some((e) => e.item === g.item));

/** Dragon's Eye: the common stones (weight 3; shards of luck and knowledge five times as often) and its great stones on top. */
export const EYE_GEMS: GemFind[] = [
  ...GEMS.map((g) => ({ ...g, weight: g.item === "shard_of_luck" || g.item === "shard_of_knowledge" ? 15 : 3 })),
  ...EYE_ONLY,
];

export type HerbKind = "life" | "mana" | "attack" | "defense" | "stamina" | "poison";

/** Wild herbs on meadows, fields, heath and hills. Far lands and more skill find better ones. */
export const HERBS: { item: ItemKey; minDistance: number; minSkill: number; weight: number }[] = [
  { item: "wild_mint", minDistance: 0, minSkill: 0, weight: 14 },
  { item: "goldenroot", minDistance: 60, minSkill: 30, weight: 6 },
  { item: "shepherds_purse", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "marsh_arnica", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "wild_hops", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "milkvetch", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "hemlock", minDistance: 0, minSkill: 0, weight: 10 },
  { item: "foxglove", minDistance: 0, minSkill: 0, weight: 10 },
  { item: "nightshade", minDistance: 20, minSkill: 15, weight: 6 },
  { item: "wolfsbane", minDistance: 60, minSkill: 30, weight: 3 },
  { item: "black_lotus", minDistance: 100, minSkill: 50, weight: 2 },
  { item: "yarrow", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "sweet_flag", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "thyme", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "bitterleaf", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "henbane", minDistance: 60, minSkill: 30, weight: 3 },
  { item: "edelweiss", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "night_jasmine", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "valerian", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "porcini", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "death_cap", minDistance: 60, minSkill: 30, weight: 3 },
  { item: "ginseng", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "moonroot", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "ephedra", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "mandrake", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "celandine", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "sorrel", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "chicory", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "blackberry", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "plantain", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "chamomile", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "calendula", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "st_johns_wort", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "sea_buckthorn", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "rosehip", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "nettle", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "coltsfoot", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "lungwort", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "cowberry", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "cloudberry", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "sage", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "aloe", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "great_burnet", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "ladys_mantle", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "elderflower", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "wild_strawberry", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "linden_blossom", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "dragons_blood", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "silverweed", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "lemon_balm", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "eleuthero", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "sophora", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "black_rose", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "lavender", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "mistletoe", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "periwinkle", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "cornflower", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "bluebell", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "forget_me_not", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "water_lily", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "white_lotus", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "borage", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "schisandra", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "ginkgo", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "skullcap", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "heather", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "moonwort", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "iris", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "violet", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "passionflower", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "sweet_clover", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "snowdrop", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "saffron", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "juniper", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "horsetail", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "aralia", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "oak_moss", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "burdock", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "thistle", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "lichen", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "chanterelle", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "truffle", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "morel", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "willow_bark", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "club_moss", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "comfrey", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "milk_thistle", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "stonecrop", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "reishi", minDistance: 150, minSkill: 80, weight: 2 },
  { item: "tansy", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "chaga", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "red_pepper", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "ginger", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "garlic", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "horseradish", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "mustard", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "ramsons", minDistance: 0, minSkill: 0, weight: 20 },
  { item: "rosemary", minDistance: 20, minSkill: 15, weight: 12 },
  { item: "cinnamon", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "clove", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "firethorn", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "black_pepper", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "wormwood", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "leuzea", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "galangal", minDistance: 60, minSkill: 30, weight: 7 },
  { item: "hogweed", minDistance: 60, minSkill: 30, weight: 3 },
  { item: "fly_agaric", minDistance: 20, minSkill: 15, weight: 6 },
  { item: "datura", minDistance: 20, minSkill: 15, weight: 6 },
  { item: "ergot", minDistance: 0, minSkill: 0, weight: 10 },
  { item: "male_fern", minDistance: 20, minSkill: 15, weight: 6 },
];

/** Trees in forests and woods. */
export const WOODS: { item: ItemKey; minDistance: number; minSkill: number; weight: number }[] = [
  { item: "pine_log", minDistance: 0, minSkill: 0, weight: 40 },
  { item: "birch_log", minDistance: 0, minSkill: 0, weight: 35 },
  { item: "hazelnut", minDistance: 0, minSkill: 0, weight: 10 },
  { item: "ash_log", minDistance: 20, minSkill: 15, weight: 20 },
  { item: "oak_log", minDistance: 35, minSkill: 20, weight: 14 },
  { item: "walnut", minDistance: 35, minSkill: 20, weight: 6 },
  { item: "yew_log", minDistance: 60, minSkill: 35, weight: 8 },
  { item: "cedar_nut", minDistance: 100, minSkill: 50, weight: 4 },
  { item: "ironwood_log", minDistance: 150, minSkill: 70, weight: 3 },
];

/** What bites in the river. Rare catches need more Fishing skill. */
export const CATCH: { item: ItemKey; minSkill: number; weight: number }[] = [
  { item: "gudgeon", minSkill: 0, weight: 24 },
  { item: "roach", minSkill: 0, weight: 20 },
  { item: "old_boot", minSkill: 0, weight: 12 },
  { item: "perch", minSkill: 0, weight: 10 },
  { item: "crucian", minSkill: 10, weight: 8 },
  { item: "sterlet", minSkill: 15, weight: 6 },
  { item: "bream", minSkill: 15, weight: 5 },
  { item: "tiny_pearl", minSkill: 10, weight: 4 },
  { item: "zander", minSkill: 25, weight: 3 },
  { item: "pufferfish", minSkill: 25, weight: 3 },
  { item: "small_pearl", minSkill: 30, weight: 2 },
  { item: "snapping_turtle", minSkill: 30, weight: 2 },
  { item: "carp", minSkill: 40, weight: 1 },
  { item: "sturgeon", minSkill: 50, weight: 1 },
  { item: "river_pearl", minSkill: 60, weight: 1 },
  { item: "catfish", minSkill: 80, weight: 1 },
];

/** Nuts grow only in the Nut Grove, never on ordinary trees. */
export const NUTS: ItemKey[] = ["hazelnut", "walnut", "cedar_nut"];

/** Out in the wild only one tile in this many of meadow (or forest) has herbs (or trees worth chopping). */
export const WILD_SPOT_EVERY = 5;

/** Herb glades and groves: a square of tiles (radius around the centre) where every tile has herbs or trees. */
export type Patch = { name: string; x: number; y: number; radius: number; kind: "glade" | "grove" | "nuts" };
export const PATCHES: Patch[] = [
  ...Object.values(CITY_DEFS).map((c): Patch => ({ name: `${c.name} Herb Glade`, x: c.x - 5, y: c.y + 5, radius: 1, kind: "glade" })),
  ...Object.values(CITY_DEFS).map((c): Patch => ({ name: `${c.name} Grove`, x: c.x - 5, y: c.y - 5, radius: 1, kind: "grove" })),
  { name: "The Nut Grove", x: 275, y: -280, radius: 2, kind: "nuts" },
];

export const NUT_GROVE = PATCHES[PATCHES.length - 1];

/** The glade or grove on this tile, if any. */
export function patchAt(x: number, y: number): Patch | undefined {
  return PATCHES.find((p) => Math.abs(x - p.x) <= p.radius && Math.abs(y - p.y) <= p.radius);
}

export const NATURE = {
  /** Herbalism grows after a find with chance herbUpPerSkill / skill %. */
  herbUpPerSkill: 20,
  /** Herbs: chance (%) to find something = base + skill, at most max. */
  herbChanceBase: 40,
  herbChanceMax: 95,
  /** Chopping a tree costs stamina. */
  chopStamina: 2,
  /** Fishing: pause between casts = this / ⌈√skill⌉ seconds, at least fishMinSeconds. */
  fishSeconds: 120,
  fishMinSeconds: 10,
  /** A picked herb tile grows back after this many minutes, a felled tree after these… */
  herbRegrowMinutes: 10,
  treeRegrowMinutes: 25,
  /** …and faster with skill: at regrowSkillMax (Herbalism or Woodcutting) only this share of the time. */
  regrowMinShare: 0.5,
  regrowSkillMax: 300,
};

/** Seconds until a picked tile (herbs) or a felled tree (wood) grows back, by the gatherer's skill. */
export function regrowSeconds(kind: "herbs" | "wood", skill: number) {
  const base = (kind === "herbs" ? NATURE.herbRegrowMinutes : NATURE.treeRegrowMinutes) * 60;
  const share = 1 - (1 - NATURE.regrowMinShare) * (Math.min(Math.max(skill, 0), NATURE.regrowSkillMax) / NATURE.regrowSkillMax);
  return Math.round(base * share);
}

export const harvestKey = (kind: "herbs" | "wood", x: number, y: number) => `${kind}:${x}:${y}`;

/** The Brightwater river runs from north to south across the whole map, east of the capital. */
export function riverX(y: number) {
  return 40 + Math.round(15 * Math.sin(y / 30));
}

export const RIVER_NAME = "Brightwater";
