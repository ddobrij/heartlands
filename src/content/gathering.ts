// Gathering: our own mines, ores and numbers. Change balance here.

import type { ItemKey } from "./items";
import { ALL_ORES } from "./smithing";

export const GATHERING = {
  /** Every skill starts here. */
  startSkill: 10,
  maxSkill: 300,
  /** Pause between two digs in a mine, in seconds; from skill 100 it is this minus √skill. Each dig also costs 1 stamina, like a step. */
  cooldownSeconds: 21,
  /** Experience for each new skill point: new skill × this. */
  xpPerSkillPoint: 100,
  /** Ore and gem mines: success is skill % below 50, then 50% up to 99, and always from 100. */
  mineChanceCap: 50,
  sureFromSkill: 100,
  /** Gold diggings: a nugget of 0 to Prospecting gold, so it grows with the skill. */
};

/** Seconds of rest after a dig in a mine. */
export const digCooldown = (skill: number) => (skill > 100 ? Math.ceil(GATHERING.cooldownSeconds - Math.sqrt(skill)) : GATHERING.cooldownSeconds);

export type SkillKey = "prospecting" | "mining" | "delving" | "herbalism" | "woodcutting" | "fishing";

export const SKILLS: Record<SkillKey, { name: string; description: string }> = {
  prospecting: { name: "Prospecting", description: "Digging gold out of the diggings. More skill, bigger nuggets." },
  mining: { name: "Mining", description: "Breaking ore in the mine. More skill, fewer misses." },
  delving: { name: "Delving", description: "Cutting tiny gems, shards and rune stones out of the gem mines." },
  herbalism: { name: "Herbalism", description: "Picked herbs grow back sooner. Which herbs you find depends only on how far from the capital you are." },
  woodcutting: { name: "Woodcutting", description: "Felling trees in forests and woods. Felled trees grow back sooner." },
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

/** Mines are shared by all players: when the stock runs out, it refills a day later. Ore and gem mines of a kind are all the same; the far gold mines give double and triple nuggets. */
export const MINES: Record<MineKey, { kind: MineKind; skill: SkillKey; action: string; stock: number; refillHours: number; goldFactor?: number }> = {
  copperpenny: { kind: "gold", skill: "prospecting", action: "Dig for gold", stock: 20_000, refillHours: 24 },
  sunreef: { kind: "gold", skill: "prospecting", action: "Dig for gold", stock: 30_000, refillHours: 24, goldFactor: 2 },
  kingsgold: { kind: "gold", skill: "prospecting", action: "Dig for gold", stock: 50_000, refillHours: 24, goldFactor: 3 },
  fivecoin: { kind: "ore", skill: "mining", action: "Mine ore", stock: 500, refillHours: 24 },
  irondeep: { kind: "ore", skill: "mining", action: "Mine ore", stock: 500, refillHours: 24 },
  starfall: { kind: "ore", skill: "mining", action: "Mine ore", stock: 500, refillHours: 24 },
  glimmerdeep: { kind: "gem", skill: "delving", action: "Cut gems", stock: 200, refillHours: 24 },
  crystal_hollow: { kind: "gem", skill: "delving", action: "Cut gems", stock: 200, refillHours: 24 },
  dragons_eye: { kind: "gem", skill: "delving", action: "Cut gems", stock: 200, refillHours: 24 },
  pit: { kind: "pit", skill: "mining", action: "Mine deep ore", stock: 500, refillHours: 24 },
};

/** Every ore mine (the Pit too) gives any of the 20 ores, each as likely as the next, on any day. */
export const ORES: Find[] = ALL_ORES.map((item) => ({ item, minSkill: 0, weight: 1 }));
