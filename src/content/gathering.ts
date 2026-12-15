// Gathering: our own mines, ores and numbers. Change balance here.

import type { ItemKey } from "./items";
import { ALL_ORES } from "./smithing";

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
  /** Gold diggings: a nugget of 0 to Prospecting gold (times the mine's factor), so it grows with the skill. */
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

/** The star ores: only Starfall gives them, and only to a skilled miner. */
export const STAR_ONLY: Find[] = [
  { item: "platinum_ore", minSkill: 90, weight: 10 },
  { item: "lithium_ore", minSkill: 90, weight: 10 },
  { item: "adamantite_ore", minSkill: 120, weight: 5 },
  { item: "palladium_ore", minSkill: 120, weight: 5 },
  { item: "starsteel_ore", minSkill: 160, weight: 2 },
  { item: "moonsilver_ore", minSkill: 160, weight: 2 },
];

/** Every ore mine (Fivecoin, the Pit, Irondeep, Starfall) gives any other ore, each as likely as the next, on any day. */
export const ORES: Find[] = ALL_ORES.filter((item) => !STAR_ONLY.some((o) => o.item === item)).map((item) => ({ item, minSkill: 0, weight: 1 }));

/** Starfall: the common ores (each weight 7) and its own star ores on top. */
export const STAR_ORES: Find[] = [...ORES.map((o) => ({ ...o, weight: 7 })), ...STAR_ONLY];
