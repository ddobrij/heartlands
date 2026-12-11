// Merchant quests: traders out in the wild around the cities. Each wants one
// thing once; bring it for experience and gold. When you have helped every
// trader of a ring, its Trademaster gives a bonus. Our own names and numbers.

import type { ItemKey } from "./items";

export type TraderGroup = "elmswatch" | "greyhollow" | "saltmarch";

export type Trader = {
  key: string;
  name: string;
  x: number;
  y: number;
  group: TraderGroup;
  wants: ItemKey;
  quantity: number;
  xp: number;
  gold: number;
  line: string;
};

export const TRADER_GROUPS: Record<TraderGroup, { name: string; master: { key: string; name: string; x: number; y: number }; xp: number; gold: number; item: ItemKey }> = {
  elmswatch: { name: "the Elmswatch ring", master: { key: "master_elm", name: "Trademaster Osric", x: 30, y: 28 }, xp: 3_000, gold: 300, item: "silver_ring" },
  greyhollow: { name: "the Greyhollow ring", master: { key: "master_grey", name: "Trademaster Hilde", x: -68, y: 60 }, xp: 8_000, gold: 800, item: "hunters_bracelet" },
  saltmarch: { name: "the Saltmarch ring", master: { key: "master_salt", name: "Trademaster Corvin", x: 92, y: -98 }, xp: 20_000, gold: 2_000, item: "guards_ring" },
};

export const TRADERS: Trader[] = [
  // Around Elmswatch [27, 33]
  { key: "brannoc", name: "Brannoc the Pedlar", x: 20, y: 38, group: "elmswatch", wants: "crystal_shard", quantity: 1, xp: 800, gold: 40, line: "A clear crystal for my lantern, friend?" },
  { key: "tilda", name: "Tilda the Fletcher", x: 33, y: 41, group: "elmswatch", wants: "birch_log", quantity: 3, xp: 800, gold: 40, line: "Birch for arrow shafts, three logs if you please." },
  { key: "joss", name: "Joss the Tinker", x: 35, y: 26, group: "elmswatch", wants: "tin_ore", quantity: 3, xp: 800, gold: 40, line: "I mend pots. I need tin." },
  { key: "marigold", name: "Marigold the Herb-Wife", x: 22, y: 27, group: "elmswatch", wants: "wild_hops", quantity: 2, xp: 800, gold: 40, line: "Hops for my ale, two bunches." },
  { key: "pell", name: "Pell the Furrier", x: 28, y: 44, group: "elmswatch", wants: "cat_pelt", quantity: 2, xp: 800, gold: 40, line: "Soft cat pelts make fine mittens." },
  // Around Greyhollow [-73, 66]
  { key: "edwy", name: "Edwy the Scribe", x: -80, y: 70, group: "greyhollow", wants: "shard_of_magic", quantity: 1, xp: 2_000, gold: 100, line: "A shard of magic for my ink, and I will write your name in gold." },
  { key: "runa", name: "Runa the Carver", x: -66, y: 74, group: "greyhollow", wants: "rune_g", quantity: 1, xp: 2_000, gold: 100, line: "I collect runes. G is missing." },
  { key: "brock", name: "Brock the Smith", x: -60, y: 64, group: "greyhollow", wants: "cobalt_ore", quantity: 2, xp: 2_000, gold: 100, line: "Cobalt. Two pieces. Blue and hard." },
  { key: "ysolde", name: "Ysolde the Healer", x: -78, y: 58, group: "greyhollow", wants: "valerian", quantity: 3, xp: 2_000, gold: 100, line: "Valerian helps my patients sleep." },
  { key: "garm", name: "Garm the Hunter", x: -85, y: 64, group: "greyhollow", wants: "wolf_pelt", quantity: 2, xp: 2_000, gold: 100, line: "Wolf pelts. The winter is long here." },
  // Around Saltmarch [97, -104]
  { key: "silas", name: "Silas the Fishmonger", x: 104, y: -110, group: "saltmarch", wants: "sturgeon", quantity: 1, xp: 5_000, gold: 250, line: "A sturgeon for the lord's table!" },
  { key: "wenna", name: "Wenna the Jeweller", x: 90, y: -112, group: "saltmarch", wants: "small_ruby", quantity: 1, xp: 5_000, gold: 250, line: "A small ruby for a bride's ring." },
  { key: "orrin", name: "Orrin the Armourer", x: 108, y: -97, group: "saltmarch", wants: "manganese_ore", quantity: 3, xp: 5_000, gold: 250, line: "Manganese. My plates must not dent." },
  { key: "fenna", name: "Fenna the Witch", x: 85, y: -100, group: "saltmarch", wants: "mandrake", quantity: 1, xp: 5_000, gold: 250, line: "A mandrake root. Do not ask why." },
  { key: "hrolf", name: "Hrolf the Shipwright", x: 100, y: -92, group: "saltmarch", wants: "yew_log", quantity: 4, xp: 5_000, gold: 250, line: "Yew for my masts, four logs." },
];

/** Who stands on this tile, if anyone. */
export function traderAt(x: number, y: number) {
  const t = TRADERS.find((q) => q.x === x && q.y === y);
  if (t) return { kind: "trader" as const, trader: t };
  const g = (Object.keys(TRADER_GROUPS) as TraderGroup[]).find((k) => TRADER_GROUPS[k].master.x === x && TRADER_GROUPS[k].master.y === y);
  if (g) return { kind: "master" as const, group: g };
  return null;
}
