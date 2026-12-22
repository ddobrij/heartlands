// Gems, herbs, wood and fish: what the land gives. Our own names and numbers.

import type { ItemKey } from "./items";
import { TRADERS, TRADER_GROUPS } from "./quests";
import { CITY_DEFS } from "./world";

type GemFind = { item: ItemKey; minSkill: number; weight: number };

/**
 * Every gem mine gives only tiny stones, shards, crystal, rune stones and coal,
 * each as likely as the next. Bigger stones are made at the jeweller: five of a
 * size make one of the next.
 */
export const GEMS: GemFind[] = (
  [
    "rune_stone",
    "lump_of_coal",
    "crystal_shard",
    "shard_of_life",
    "shard_of_magic",
    "shard_of_luck",
    "shard_of_knowledge",
    "tiny_ruby",
    "tiny_pearl",
    "tiny_emerald",
    "tiny_topaz",
    "tiny_obsidian",
    "tiny_diamond",
    "tiny_aquamarine",
    "tiny_opal",
    "tiny_amethyst",
    "tiny_sapphire",
    "tiny_chrysolite",
    "tiny_jasper",
    "tiny_jet",
  ] as ItemKey[]
).map((item) => ({ item, minSkill: 0, weight: 1 }));


export type HerbKind = "life" | "mana" | "attack" | "defense" | "stamina" | "poison";

/** Wild herbs on meadows, fields, heath and hills. Far lands and more skill find better ones. */
export const HERBS: { item: ItemKey; minDistance: number; weight: number }[] = [
  { item: "wild_mint", minDistance: 0, weight: 14 },
  { item: "goldenroot", minDistance: 60, weight: 6 },
  { item: "shepherds_purse", minDistance: 0, weight: 20 },
  { item: "marsh_arnica", minDistance: 0, weight: 20 },
  { item: "wild_hops", minDistance: 20, weight: 12 },
  { item: "milkvetch", minDistance: 0, weight: 20 },
  { item: "hemlock", minDistance: 0, weight: 10 },
  { item: "foxglove", minDistance: 0, weight: 10 },
  { item: "nightshade", minDistance: 20, weight: 6 },
  { item: "wolfsbane", minDistance: 60, weight: 3 },
  { item: "black_lotus", minDistance: 100, weight: 2 },
  { item: "yarrow", minDistance: 100, weight: 4 },
  { item: "sweet_flag", minDistance: 150, weight: 2 },
  { item: "thyme", minDistance: 100, weight: 4 },
  { item: "bitterleaf", minDistance: 20, weight: 12 },
  { item: "henbane", minDistance: 60, weight: 3 },
  { item: "edelweiss", minDistance: 100, weight: 4 },
  { item: "night_jasmine", minDistance: 60, weight: 7 },
  { item: "valerian", minDistance: 60, weight: 7 },
  { item: "porcini", minDistance: 60, weight: 7 },
  { item: "death_cap", minDistance: 60, weight: 3 },
  { item: "ginseng", minDistance: 150, weight: 2 },
  { item: "moonroot", minDistance: 150, weight: 2 },
  { item: "ephedra", minDistance: 150, weight: 2 },
  { item: "mandrake", minDistance: 150, weight: 2 },
  { item: "celandine", minDistance: 100, weight: 4 },
  { item: "sorrel", minDistance: 100, weight: 4 },
  { item: "chicory", minDistance: 60, weight: 7 },
  { item: "blackberry", minDistance: 60, weight: 7 },
  { item: "plantain", minDistance: 20, weight: 12 },
  { item: "chamomile", minDistance: 20, weight: 12 },
  { item: "calendula", minDistance: 20, weight: 12 },
  { item: "st_johns_wort", minDistance: 60, weight: 7 },
  { item: "sea_buckthorn", minDistance: 60, weight: 7 },
  { item: "rosehip", minDistance: 20, weight: 12 },
  { item: "nettle", minDistance: 0, weight: 20 },
  { item: "coltsfoot", minDistance: 20, weight: 12 },
  { item: "lungwort", minDistance: 20, weight: 12 },
  { item: "cowberry", minDistance: 20, weight: 12 },
  { item: "cloudberry", minDistance: 60, weight: 7 },
  { item: "sage", minDistance: 60, weight: 7 },
  { item: "aloe", minDistance: 60, weight: 7 },
  { item: "great_burnet", minDistance: 100, weight: 4 },
  { item: "ladys_mantle", minDistance: 60, weight: 7 },
  { item: "elderflower", minDistance: 20, weight: 12 },
  { item: "wild_strawberry", minDistance: 0, weight: 20 },
  { item: "linden_blossom", minDistance: 20, weight: 12 },
  { item: "dragons_blood", minDistance: 100, weight: 4 },
  { item: "silverweed", minDistance: 60, weight: 7 },
  { item: "lemon_balm", minDistance: 20, weight: 12 },
  { item: "eleuthero", minDistance: 150, weight: 2 },
  { item: "sophora", minDistance: 60, weight: 7 },
  { item: "black_rose", minDistance: 60, weight: 7 },
  { item: "lavender", minDistance: 20, weight: 12 },
  { item: "mistletoe", minDistance: 60, weight: 7 },
  { item: "periwinkle", minDistance: 20, weight: 12 },
  { item: "cornflower", minDistance: 0, weight: 20 },
  { item: "bluebell", minDistance: 20, weight: 12 },
  { item: "forget_me_not", minDistance: 0, weight: 20 },
  { item: "water_lily", minDistance: 60, weight: 7 },
  { item: "white_lotus", minDistance: 100, weight: 4 },
  { item: "borage", minDistance: 20, weight: 12 },
  { item: "schisandra", minDistance: 100, weight: 4 },
  { item: "ginkgo", minDistance: 100, weight: 4 },
  { item: "skullcap", minDistance: 20, weight: 12 },
  { item: "heather", minDistance: 20, weight: 12 },
  { item: "moonwort", minDistance: 60, weight: 7 },
  { item: "iris", minDistance: 20, weight: 12 },
  { item: "violet", minDistance: 0, weight: 20 },
  { item: "passionflower", minDistance: 60, weight: 7 },
  { item: "sweet_clover", minDistance: 20, weight: 12 },
  { item: "snowdrop", minDistance: 60, weight: 7 },
  { item: "saffron", minDistance: 100, weight: 4 },
  { item: "juniper", minDistance: 150, weight: 2 },
  { item: "horsetail", minDistance: 100, weight: 4 },
  { item: "aralia", minDistance: 60, weight: 7 },
  { item: "oak_moss", minDistance: 20, weight: 12 },
  { item: "burdock", minDistance: 20, weight: 12 },
  { item: "thistle", minDistance: 20, weight: 12 },
  { item: "lichen", minDistance: 20, weight: 12 },
  { item: "chanterelle", minDistance: 20, weight: 12 },
  { item: "truffle", minDistance: 100, weight: 4 },
  { item: "morel", minDistance: 60, weight: 7 },
  { item: "willow_bark", minDistance: 60, weight: 7 },
  { item: "club_moss", minDistance: 20, weight: 12 },
  { item: "comfrey", minDistance: 60, weight: 7 },
  { item: "milk_thistle", minDistance: 100, weight: 4 },
  { item: "stonecrop", minDistance: 60, weight: 7 },
  { item: "reishi", minDistance: 150, weight: 2 },
  { item: "tansy", minDistance: 100, weight: 4 },
  { item: "chaga", minDistance: 100, weight: 4 },
  { item: "red_pepper", minDistance: 100, weight: 4 },
  { item: "ginger", minDistance: 60, weight: 7 },
  { item: "garlic", minDistance: 20, weight: 12 },
  { item: "horseradish", minDistance: 20, weight: 12 },
  { item: "mustard", minDistance: 20, weight: 12 },
  { item: "ramsons", minDistance: 0, weight: 20 },
  { item: "rosemary", minDistance: 20, weight: 12 },
  { item: "cinnamon", minDistance: 60, weight: 7 },
  { item: "clove", minDistance: 60, weight: 7 },
  { item: "firethorn", minDistance: 100, weight: 4 },
  { item: "black_pepper", minDistance: 60, weight: 7 },
  { item: "wormwood", minDistance: 60, weight: 7 },
  { item: "leuzea", minDistance: 100, weight: 4 },
  { item: "galangal", minDistance: 60, weight: 7 },
  { item: "hogweed", minDistance: 60, weight: 3 },
  { item: "fly_agaric", minDistance: 20, weight: 6 },
  { item: "datura", minDistance: 20, weight: 6 },
  { item: "ergot", minDistance: 0, weight: 10 },
  { item: "male_fern", minDistance: 20, weight: 6 },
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

/** Herb glades and groves: tiles around the centre where every tile has herbs or trees. A grove is a square (radius);
 *  a herb glade lists its own tiles (cells, offsets from the centre): a round patch of 17 to 19 (owner's word). */
export type Patch = { name: string; x: number; y: number; radius: number; kind: "glade" | "grove" | "nuts"; cells?: [number, number][] };

/** A herb glade's tiles: 5 × 5 without the corners (21), less a few of the tiles next to the corners, picked by the glade's name,
 *  so that 17 to 19 tiles have herbs. Tiles in `blocked` (a trader's stall) are left out and count among the missing ones. */
export function gladeCells(seed: string, blocked: [number, number][] = []): [number, number][] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const next = () => ((h = Math.imul(h ^ (h >>> 15), 2654435761) ^ 0x9e3779b9) >>> 0);
  const key = (dx: number, dy: number) => `${dx},${dy}`;
  const gone = new Set(blocked.map(([dx, dy]) => key(dx, dy)));
  const round: [number, number][] = [];
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (!(Math.abs(dx) === 2 && Math.abs(dy) === 2)) round.push([dx, dy]);
  const target = 17 + (next() % 3);
  const nearCorners = ([[-2, -1], [-1, -2], [1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1]] as [number, number][]).filter(([dx, dy]) => !gone.has(key(dx, dy)));
  let left = round.filter(([dx, dy]) => !gone.has(key(dx, dy))).length;
  while (left > target && nearCorners.length) {
    const [dx, dy] = nearCorners.splice(next() % nearCorners.length, 1)[0];
    gone.add(key(dx, dy));
    left--;
  }
  return round.filter(([dx, dy]) => !gone.has(key(dx, dy)));
}

/** Trader stalls and trademasters' tents stand where they stand: a glade grows around them. */
const STALLS: [number, number][] = [...TRADERS.map((t): [number, number] => [t.x, t.y]), ...Object.values(TRADER_GROUPS).map((g): [number, number] => [g.master.x, g.master.y])];

const glade = (name: string, x: number, y: number): Patch => ({
  name,
  x,
  y,
  radius: 2,
  kind: "glade",
  cells: gladeCells(name, STALLS.map(([sx, sy]): [number, number] => [sx - x, sy - y])),
});

export const PATCHES: Patch[] = [
  ...Object.values(CITY_DEFS).map((c): Patch => glade(`${c.name} Herb Glade`, c.x - 5, c.y + 5)),
  ...Object.values(CITY_DEFS).map((c): Patch => ({ name: `${c.name} Grove`, x: c.x - 5, y: c.y - 5, radius: 1, kind: "grove" })),
  { name: "The Nut Grove", x: 275, y: -280, radius: 2, kind: "nuts" },
];

export const NUT_GROVE = PATCHES[PATCHES.length - 1];

/** The glade or grove on this tile, if any. */
export function patchAt(x: number, y: number): Patch | undefined {
  return PATCHES.find((p) =>
    p.cells ? p.cells.some(([dx, dy]) => p.x + dx === x && p.y + dy === y) : Math.abs(x - p.x) <= p.radius && Math.abs(y - p.y) <= p.radius,
  );
}

/** Every tile of a glade or grove. */
export function patchCells(p: Patch): [number, number][] {
  if (p.cells) return p.cells.map(([dx, dy]) => [p.x + dx, p.y + dy]);
  const out: [number, number][] = [];
  for (let dx = -p.radius; dx <= p.radius; dx++) for (let dy = -p.radius; dy <= p.radius; dy++) out.push([p.x + dx, p.y + dy]);
  return out;
}

export const NATURE = {
  /** Herbalism grows after a find with chance herbUpPerSkill / skill % (as in the old game: 1 / skill × 10). */
  herbUpPerSkill: 10,
  /** Herbs: chance (%) to find something = base + skill, at most max. As in the old game: picking always works. */
  herbChanceBase: 100,
  herbChanceMax: 100,
  /** Tops of the land skills, as in the old game. */
  herbalismMax: 2000,
  woodcuttingMax: 2000,
  /** Fishing keeps our own top (the old game had 500). */
  fishingMax: 300,
  /** Chopping a tree costs stamina. */
  chopStamina: 2,
  /** Fishing: pause between casts = this / ⌈√skill⌉ seconds, at least fishMinSeconds (our own, faster than the old game's 300). */
  fishSeconds: 120,
  fishMinSeconds: 10,
  /** A picked herb tile grows back after this many minutes at Herbalism herbRegrowFullSkill or less, a felled tree after these (ours; the old game had an hour)… */
  herbRegrowMinutes: 10,
  /** Herbalism only speeds up regrowth (owner's word): every point above herbRegrowFullSkill takes herbRegrowStepPct % off the time left,
   *  at least herbRegrowMinSeconds. 10 → 600 s, 11 → 597, 12 → 594, 50 → 491, 100 → 382, 200 → 231, 468 and up → 60. */
  herbRegrowFullSkill: 10,
  herbRegrowStepPct: 0.5,
  herbRegrowMinSeconds: 60,
  /** In a herb glade this share (%) of finds comes from every herb in the land, whatever the distance: so newcomers too now and then find the rarest (owner's word). */
  gladeAnyHerbPct: 5,
  treeRegrowMinutes: 25,
  /** Trees: faster with Woodcutting, at regrowSkillMax only this share of the time. 1 = never faster, as in the old game. */
  regrowMinShare: 1,
  regrowSkillMax: 300,
};

/** A wait to the second, "9 min 25 s": rounded up to minutes, a few points of Herbalism would not show. */
export function waitText(seconds: number) {
  const min = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (min === 0) return `${s} s`;
  return s === 0 ? `${min} min` : `${min} min ${s} s`;
}

/** Seconds until a picked tile (herbs) or a felled tree (wood) grows back, by the gatherer's skill. */
export function regrowSeconds(kind: "herbs" | "wood", skill: number) {
  if (kind === "herbs") {
    const steps = Math.max(0, skill - NATURE.herbRegrowFullSkill);
    const full = NATURE.herbRegrowMinutes * 60 * (1 - NATURE.herbRegrowStepPct / 100) ** steps;
    return Math.max(NATURE.herbRegrowMinSeconds, Math.round(full));
  }
  const base = NATURE.treeRegrowMinutes * 60;
  const share = 1 - (1 - NATURE.regrowMinShare) * (Math.min(Math.max(skill, 0), NATURE.regrowSkillMax) / NATURE.regrowSkillMax);
  return Math.round(base * share);
}

export const harvestKey = (kind: "herbs" | "wood", x: number, y: number) => `${kind}:${x}:${y}`;

/** The Brightwater river runs from north to south across the whole map, east of the capital. */
export function riverX(y: number) {
  return 40 + Math.round(15 * Math.sin(y / 30));
}

export const RIVER_NAME = "Brightwater";
