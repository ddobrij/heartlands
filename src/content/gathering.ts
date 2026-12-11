// Gathering: our own mines, ores and numbers. Change balance here.

import type { ItemKey } from "./items";

export const GATHERING = {
  /** Every skill starts here. */
  startSkill: 10,
  maxSkill: 300,
  /** Pause between two digs, in seconds. Digging does not cost stamina. */
  cooldownSeconds: 20,
  /** Experience for each new skill point: new skill × this. */
  xpPerSkillPoint: 100,
  /** Chance (%) that ore mining succeeds: base + skill, at most max. */
  mineChanceBase: 20,
  mineChanceMax: 90,
  /** Gold diggings: a nugget of 1 to goldMax gold, or nothing.
   *  Chance (%) of nothing = zeroStart − skill / zeroSkillDivisor, at least zeroMin. */
  goldMax: 100,
  zeroStart: 65,
  zeroSkillDivisor: 5,
  zeroMin: 10,
};

export type SkillKey = "prospecting" | "mining" | "delving" | "herbalism" | "woodcutting" | "fishing";

export const SKILLS: Record<SkillKey, { name: string; description: string }> = {
  prospecting: { name: "Prospecting", description: "Digging gold out of the diggings. More skill, bigger nuggets." },
  mining: { name: "Mining", description: "Breaking ore in the mine. More skill, fewer misses and rarer ore." },
  delving: { name: "Delving", description: "Cutting gems and rune stones out of Glimmerdeep." },
  herbalism: { name: "Herbalism", description: "Finding wild herbs. Better herbs grow far from the capital." },
  woodcutting: { name: "Woodcutting", description: "Felling trees in forests and woods." },
  fishing: { name: "Fishing", description: "Fishing in the Brightwater. More skill, shorter waits and rarer catches." },
};

export type MineKey =
  | "copperpenny"
  | "sunreef"
  | "kingsgold"
  | "fivecoin"
  | "irondeep"
  | "starfall"
  | "glimmerdeep"
  | "crystal_hollow"
  | "dragons_eye"
  | "pit";

export type MineKind = "gold" | "ore" | "gem" | "pit";

type Find = { item: ItemKey; minSkill: number; weight: number };

/** Mines are shared by all players: when the stock runs out, it refills later. Far mines are richer. */
export const MINES: Record<
  MineKey,
  { kind: MineKind; skill: SkillKey; action: string; stock: number; refillHours: number; goldFactor?: number; finds?: Find[] }
> = {
  copperpenny: { kind: "gold", skill: "prospecting", action: "Dig for gold", stock: 20_000, refillHours: 24 },
  sunreef: { kind: "gold", skill: "prospecting", action: "Dig for gold", stock: 30_000, refillHours: 24, goldFactor: 2 },
  kingsgold: { kind: "gold", skill: "prospecting", action: "Dig for gold", stock: 50_000, refillHours: 24, goldFactor: 3 },
  fivecoin: { kind: "ore", skill: "mining", action: "Mine ore", stock: 500, refillHours: 24 },
  irondeep: { kind: "ore", skill: "mining", action: "Mine ore", stock: 400, refillHours: 24 },
  starfall: { kind: "ore", skill: "mining", action: "Mine ore", stock: 300, refillHours: 24 },
  glimmerdeep: { kind: "gem", skill: "delving", action: "Cut gems", stock: 200, refillHours: 24 },
  crystal_hollow: { kind: "gem", skill: "delving", action: "Cut gems", stock: 200, refillHours: 24 },
  dragons_eye: { kind: "gem", skill: "delving", action: "Cut gems", stock: 150, refillHours: 24 },
  pit: { kind: "pit", skill: "mining", action: "Mine deep ore", stock: 300, refillHours: 24 },
};

/** Ores in the Fivecoin Mine (quality 1–4). Higher skill unlocks rarer ores. */
export const ORES: Find[] = [
  { item: "copper_ore", minSkill: 0, weight: 40 },
  { item: "zinc_ore", minSkill: 0, weight: 40 },
  { item: "tin_ore", minSkill: 12, weight: 25 },
  { item: "nickel_ore", minSkill: 12, weight: 25 },
  { item: "lead_ore", minSkill: 16, weight: 18 },
  { item: "magnesium_ore", minSkill: 16, weight: 18 },
  { item: "iron_ore", minSkill: 20, weight: 12 },
  { item: "chromium_ore", minSkill: 20, weight: 12 },
];

/** Irondeep, far out: quality 3–7. */
export const DEEP_ORES: Find[] = [
  { item: "lead_ore", minSkill: 0, weight: 30 },
  { item: "magnesium_ore", minSkill: 0, weight: 30 },
  { item: "iron_ore", minSkill: 20, weight: 25 },
  { item: "chromium_ore", minSkill: 20, weight: 25 },
  { item: "cobalt_ore", minSkill: 35, weight: 15 },
  { item: "manganese_ore", minSkill: 35, weight: 15 },
  { item: "tungsten_ore", minSkill: 50, weight: 9 },
  { item: "beryllium_ore", minSkill: 50, weight: 9 },
  { item: "titanium_ore", minSkill: 70, weight: 5 },
  { item: "antimony_ore", minSkill: 70, weight: 5 },
];

/** Starfall, at the edge of the map: quality 6–10. */
export const STAR_ORES: Find[] = [
  { item: "tungsten_ore", minSkill: 0, weight: 30 },
  { item: "beryllium_ore", minSkill: 0, weight: 30 },
  { item: "titanium_ore", minSkill: 60, weight: 20 },
  { item: "antimony_ore", minSkill: 60, weight: 20 },
  { item: "platinum_ore", minSkill: 90, weight: 10 },
  { item: "lithium_ore", minSkill: 90, weight: 10 },
  { item: "adamantite_ore", minSkill: 120, weight: 5 },
  { item: "palladium_ore", minSkill: 120, weight: 5 },
  { item: "starsteel_ore", minSkill: 160, weight: 2 },
  { item: "moonsilver_ore", minSkill: 160, weight: 2 },
];
