import { CATCH, GEMS, HERBS, NATURE, NUTS, PIT_ORES, PIT_PENALTY, WILD_SPOT_EVERY, WOODS, riverX } from "@/content/nature";
import type { ItemKey } from "@/content/items";
import { TERRAINS } from "@/content/world";
import { mineChance, skillUpChance } from "./gathering";
import { GATHERING } from "@/content/gathering";

const GATHERING_MAX = GATHERING.maxSkill;
import type { Rng } from "./combat";

export type Find = { item: ItemKey | null; skillUp: boolean };

/** Pick one entry by weight. */
export function pickWeighted<T extends { weight: number }>(list: T[], rng: Rng): T {
  const total = list.reduce((sum, e) => sum + e.weight, 0);
  let roll = rng.int(1, total);
  for (const e of list) {
    if (roll <= e.weight) return e;
    roll -= e.weight;
  }
  return list[list.length - 1];
}

/** Distance from the capital in steps (the bigger of |x| and |y|). */
export const distanceFromCapital = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y));

/** Glimmerdeep: like ore mining, but gems. */
export function cutGem(skill: number, rng: Rng, table: typeof GEMS = GEMS): Find {
  if (!rng.chance(mineChance(skill))) return { item: null, skillUp: false };
  const gem = pickWeighted(table.filter((g) => skill >= g.minSkill), rng);
  return { item: gem.item, skillUp: rng.chance(skillUpChance(skill)) };
}

/** Which ore the Pit gives today. */
export function pitOreToday(now: Date): ItemKey {
  return PIT_ORES[Math.floor(now.getTime() / 86_400_000) % PIT_ORES.length];
}

export function pitChance(skill: number) {
  return Math.max(5, mineChance(skill) - PIT_PENALTY);
}

export function digPit(skill: number, now: Date, rng: Rng): Find {
  if (!rng.chance(pitChance(skill))) return { item: null, skillUp: false };
  return { item: pitOreToday(now), skillUp: rng.chance(skillUpChance(skill)) };
}

/** Chance (%) that Herbalism grows after a find. */
export function herbUpChance(skill: number) {
  return skill >= GATHERING_MAX ? 0 : Math.round((NATURE.herbUpPerSkill / Math.max(1, skill)) * 100) / 100;
}

export function herbChance(skill: number) {
  return Math.min(NATURE.herbChanceMax, NATURE.herbChanceBase + skill);
}

/** Wild herbs: better ones grow far from the capital and need more skill to spot. */
export function gatherHerb(skill: number, distance: number, rng: Rng): Find {
  if (!rng.chance(herbChance(skill))) return { item: null, skillUp: false };
  const herb = pickWeighted(HERBS.filter((h) => distance >= h.minDistance && skill >= h.minSkill), rng);
  return { item: herb.item, skillUp: rng.chance(herbUpChance(skill)) };
}

/** Chopping always gives something; better trees grow far away. Nuts come only from the Nut Grove. */
export function chopTree(skill: number, distance: number, rng: Rng, nutGrove = false): Find {
  const wood = pickWeighted(
    WOODS.filter((w) => NUTS.includes(w.item) === nutGrove && skill >= w.minSkill && (nutGrove || distance >= w.minDistance)),
    rng,
  );
  return { item: wood.item, skillUp: rng.chance(skillUpChance(skill)) };
}

/** Fishing always catches something (even if it's a boot). */
export function catchFish(skill: number, rng: Rng): Find {
  const fish = pickWeighted(CATCH.filter((f) => skill >= f.minSkill), rng);
  return { item: fish.item, skillUp: rng.chance(skillUpChance(skill)) };
}

/** Seconds between casts. */
export function fishWait(skill: number) {
  return Math.max(NATURE.fishMinSeconds, Math.round(NATURE.fishSeconds / Math.ceil(Math.sqrt(skill))));
}

export const isRiver = (x: number, y: number) => x === riverX(y);

/** One wild meadow or forest tile in WILD_SPOT_EVERY has herbs or trees (its own hash, unrelated to the terrain). */
export function wildSpot(x: number, y: number) {
  let h = (x * 2246822519 + y * 3266489917 + 97) | 0;
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return ((h ^ (h >>> 13)) >>> 0) % WILD_SPOT_EVERY === 0;
}

type Terrain = (typeof TERRAINS)[number];
export const HERB_TERRAINS: Terrain[] = ["Meadow", "Fields", "Heath", "Hills"];
export const TREE_TERRAINS: Terrain[] = ["Forest", "Woods"];
