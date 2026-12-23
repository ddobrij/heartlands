// Smithing rules. Pure functions; randomness comes in through `rng`.

import { DUAL_WIELD, dualWields, masteryGift } from "@/content/classes";
import { heroMagic, setBonus } from "./sets";
import { spellPower } from "@/content/spells";
import { SPECIAL, STAT_LABEL, type Bonus, type BonusStat, type CraftStat } from "@/content/jewels";
import { ITEMS, isItemKey, type ItemKey } from "@/content/items";
import { CRAFTING, IMPROVE, POISONING, GEAR, MATERIAL_NAME, SMITHING, type GearKind, type Material } from "@/content/smithing";
import type { Rng } from "./combat";
import { artifactBonus, emptyBonus, gemBonus } from "./jewels";

export type MetalCounts = Partial<Record<ItemKey, number>>;

export function isGearKind(value: unknown): value is GearKind {
  return typeof value === "string" && Object.hasOwn(GEAR, value);
}

/** The material power of an item for this material, or null if it is something else. */
export function materialPower(key: ItemKey, material: Material): number | null {
  const def = ITEMS[key] as { metal?: { kind: string; power: number }; hide?: number; wood?: number };
  if (material === "hide") return def.hide ?? null;
  if (material === "wood") return def.wood ?? null;
  return def.metal && (def.metal.kind === material || def.metal.kind === "any") ? def.metal.power : null;
}

/** Checks a { material: count } choice for this kind of gear. `power` is the summed material power. */
export function checkMetals(
  kind: GearKind,
  input: unknown,
): { ok: true; metals: MetalCounts; count: number; power: number } | { ok: false; reason: string } {
  const need = GEAR[kind].metal;
  if (!input || typeof input !== "object") return { ok: false, reason: "Choose the materials first." };
  const metals: MetalCounts = {};
  let count = 0;
  let power = 0;
  for (const [key, n] of Object.entries(input)) {
    if (n === 0) continue;
    if (!isItemKey(key) || !Number.isInteger(n) || (n as number) < 0) return { ok: false, reason: "Strange materials." };
    const p = materialPower(key, need);
    if (p === null) return { ok: false, reason: `${ITEMS[key].name} won't do; a ${GEAR[kind].label.toLowerCase()} needs ${MATERIAL_NAME[need]}.` };
    metals[key] = n as number;
    count += n as number;
    power += p * (n as number);
  }
  if (count === 0) return { ok: false, reason: "Choose the materials first." };
  if (count > SMITHING.maxMetals) return { ok: false, reason: `At most ${SMITHING.maxMetals} pieces at once.` };
  return { ok: true, metals, count, power };
}

/** Gear power from the summed material power. */
export function gearPower(kind: GearKind, sum: number) {
  const rule = GEAR[kind].power;
  if (rule === "staff") return Math.max(1, Math.round(sum * CRAFTING.staffShare));
  if (rule === "pelts") return Math.max(1, Math.floor(sum / CRAFTING.peltDivisor));
  return sum;
}

/** Success chance (%): skill × factor / number of metals, within limits. */
export function forgeChance(skill: number, metalCount: number) {
  const raw = Math.ceil((skill * SMITHING.chanceFactor) / metalCount);
  return Math.min(SMITHING.chanceMax, Math.max(SMITHING.chanceMin, raw));
}

/** Chance (%) of a new skill point after a success: more metals at once, more likely. */
export function smithSkillUpChance(skill: number, metalCount: number) {
  if (skill >= SMITHING.maxSkill) return 0;
  return Math.min(100, Math.ceil((SMITHING.skillUpPerPiece * metalCount) / Math.max(1, skill)));
}

export function gearName(kind: GearKind, power: number) {
  const names = GEAR[kind].names;
  return [...names].reverse().find((n) => power >= n.from)!.name;
}

export function gearLevel(power: number) {
  return Math.max(1, Math.ceil(power / SMITHING.powerPerLevel));
}

/** Level of a piece of this power: power / 10, rounded up (forged, sewn and carved alike). */
export function madeLevel(_kind: GearKind, power: number) {
  return gearLevel(power);
}

export function gearDurability(power: number) {
  return SMITHING.durabilityBase + power * SMITHING.durabilityPerPower;
}

export type ForgeResult =
  | { ok: true; name: string; power: number; level: number; durability: number; skillUp: boolean }
  | { ok: false };

export function forge(kind: GearKind, skill: number, metalCount: number, sum: number, rng: Rng): ForgeResult {
  if (!rng.chance(forgeChance(skill, metalCount))) return { ok: false };
  const power = gearPower(kind, sum);
  return {
    ok: true,
    name: gearName(kind, power),
    power,
    level: madeLevel(kind, power),
    durability: gearDurability(power),
    skillUp: rng.chance(smithSkillUpChance(skill, metalCount)),
  };
}

/** What equipped, unbroken gear adds to the character's stats. A bow adds nothing without arrows. */
export function gearBonus(
  gear: { kind: string; power: number; level?: number; equipped: boolean; durability: number; gems?: string[]; signature?: string | null; bonus?: unknown; offhand?: boolean }[],
  arrows = 1,
  worn: { art1?: string | null; art2?: string | null; art3?: string | null; heroClass?: string | null; mastery?: string | null; level?: number } = {},
) {
  const bonus = emptyBonus();
  for (const extra of [gemBonus(gear, worn), artifactBonus(worn), setBonus(gear, worn.heroClass ?? null).bonus]) {
    for (const k of Object.keys(bonus) as (keyof typeof bonus)[]) bonus[k] += extra[k];
  }
  for (const [k, n] of Object.entries(masteryGift(worn.mastery))) bonus[k as keyof typeof bonus] += n ?? 0;
  for (const g of gear) {
    if (!g.equipped || g.durability <= 0 || !isGearKind(g.kind)) continue;
    if (GEAR[g.kind].needsArrows && arrows <= 0) continue;
    // A second weapon gives only a share of its power, and only to a class that can hold it.
    const share = !g.offhand ? 100 : dualWields(worn.mastery) ? DUAL_WIELD.share : 0;
    bonus[GEAR[g.kind].stat] += Math.round((g.power * share) / 100);
    for (const [k, n] of Object.entries(uniqueBonus(g.bonus))) bonus[k as keyof typeof bonus] += n ?? 0;
  }
  return bonus;
}

/** The extra bonuses of a one-of-a-kind piece (Gear.bonus), only known stats with whole numbers. */
export function uniqueBonus(raw: unknown): Bonus {
  const out: Bonus = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, n] of Object.entries(raw)) {
    if (k in STAT_LABEL && typeof n === "number" && Number.isFinite(n)) out[k as BonusStat] = Math.round(n);
  }
  return out;
}

/** Experience and gold (%) from everything worn (auras come on top); only gold has a cap. */
export function wornBoost(c: { gear?: Parameters<typeof gearBonus>[0] } & Parameters<typeof gearBonus>[2]) {
  const b = gearBonus(c.gear ?? [], 1, c);
  return { xp: Math.max(0, b.xp), gold: Math.min(SPECIAL.goldMax, Math.max(0, b.gold)) };
}

/** A gathering or craft skill as it counts now: the hero's own points plus what everything worn adds. Growth still uses the own points. */
export function wornSkill(c: { gear?: Parameters<typeof gearBonus>[0] } & Parameters<typeof gearBonus>[2], skill: number, stat: CraftStat) {
  return skill + Math.max(0, gearBonus(c.gear ?? [], 1, c)[stat]);
}

/** Spell power: Energy (the hero's own and from worn gear), class magic, and Knowledge from everything worn (gems, runes, artifacts), each point +knowledgeMagic%. */
export function heroSpellPower(
  c: { energy: number; heroClass: string | null; mastery: string | null; gear?: Parameters<typeof gearBonus>[0]; art1?: string | null; art2?: string | null; art3?: string | null },
  extraMagic = 0,
) {
  const { knowledge, energy } = gearBonus(c.gear ?? [], 1, c);
  return spellPower(c.energy + energy, heroMagic(c) + extraMagic + Math.round(knowledge * SPECIAL.knowledgeMagic));
}

/** Is a bow worn (it shoots one arrow per round)? */
export function wearsBow(gear: { kind: string; equipped: boolean; durability: number }[]) {
  return gear.some((g) => g.equipped && g.durability > 0 && isGearKind(g.kind) && GEAR[g.kind].needsArrows);
}

/** Arrows from one batch of wood: as many as the summed wood power. */
export function arrowsFrom(sum: number) {
  return Math.max(1, sum);
}

/** One cap for every kind now; kept per kind for callers. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function powerCap(_kind: GearKind) {
  return IMPROVE.powerCap;
}

/** Forged, sewn and carved gear: the chance (%) of upgrade grade + 1. The first has the making chance, each next −35% of the one before,
 *  but never under the 10% floor every craft has. */
export function growChance(skill: number, pieces: number, grade: number) {
  return Math.max(IMPROVE.chanceMin, Math.round(forgeChance(skill, pieces) * IMPROVE.growChanceKeep ** grade));
}

/** Forged, sewn and carved gear after an upgrade with materials of this summed power: + the power they would give a new piece
 *  (ores and wood for bows: their sum; wood for staves: × 0.6; pelts: sum / 10, at least 1). No cap: five upgrades are the limit (a sword +400 grows to +2400). */
export function grownPower(kind: GearKind, power: number, sum: number) {
  return power + gearPower(kind, sum);
}

/** A stored recipe ({ item: count }) read back, or null if it is missing or strange. */
export function recipeOf(raw: unknown): MetalCounts | null {
  if (!raw || typeof raw !== "object") return null;
  const out: MetalCounts = {};
  for (const [k, n] of Object.entries(raw)) {
    if (!isItemKey(k) || !Number.isInteger(n) || (n as number) <= 0) return null;
    out[k] = n as number;
  }
  return Object.keys(out).length ? out : null;
}

/** Oil strength from nuts. */
export const oilStrength = (nutSum: number) => Math.max(1, Math.round(Math.sqrt(nutSum)));

export function temperGain(_kind: GearKind, oil: number) {
  return oil * IMPROVE.temperGain;
}

export function temperChance(skill: number, alchemy: number, power: number, oil: number) {
  const raw = Math.floor((skill * alchemy * IMPROVE.temperFactor) / (Math.max(1, power) * oil));
  return Math.min(IMPROVE.chanceMax, Math.max(IMPROVE.chanceMin, raw));
}

/** Why a piece cannot be tempered further, or null. */
export function improveBlock(piece: { kind: GearKind; power: number; tempered: number; listed: boolean }) {
  if (piece.listed) return "It is on sale at the market.";
  if (piece.power >= powerCap(piece.kind)) return "It cannot get any stronger.";
  if (piece.tempered >= IMPROVE.maxTempers) return `At most ${IMPROVE.maxTempers} tempers.`;
  return null;
}

/** Checks a { nut: count } choice for tempering. */
export function checkNuts(input: unknown): { ok: true; counts: Record<string, number>; sum: number } | { ok: false; reason: string } {
  if (!input || typeof input !== "object") return { ok: false, reason: "Choose the nuts first." };
  const counts: Record<string, number> = {};
  let sum = 0;
  let n = 0;
  for (const [key, q] of Object.entries(input)) {
    if (q === 0) continue;
    if (!isItemKey(key) || !Number.isInteger(q) || (q as number) < 0) return { ok: false, reason: "Strange nuts." };
    const power = (ITEMS[key] as { nut?: number }).nut;
    if (!power) return { ok: false, reason: `${ITEMS[key].name} gives no oil.` };
    counts[key] = q as number;
    sum += power * (q as number);
    n += q as number;
  }
  if (n === 0) return { ok: false, reason: "Choose the nuts first." };
  if (n > IMPROVE.maxNuts) return { ok: false, reason: `At most ${IMPROVE.maxNuts} nuts at once.` };
  return { ok: true, counts, sum };
}

/** How strong one coat is: a share of the herbs' summed poison. */
export const coatStrength = (sum: number) => (sum > 0 ? Math.max(1, Math.floor(sum / POISONING.herbDivisor)) : 0);

/** Checks a { herb: count } choice of poisons. Strength is what the coat adds. */
export function checkPoisons(input: unknown): { ok: true; counts: Record<string, number>; strength: number } | { ok: false; reason: string } {
  if (!input || typeof input !== "object") return { ok: false, reason: "Choose the poisons first." };
  const counts: Record<string, number> = {};
  let strength = 0;
  let n = 0;
  for (const [key, q] of Object.entries(input)) {
    if (q === 0) continue;
    if (!isItemKey(key) || !Number.isInteger(q) || (q as number) < 0) return { ok: false, reason: "Strange herbs." };
    const herb = (ITEMS[key] as { herb?: { kind: string; power: number } }).herb;
    if (herb?.kind !== "poison") return { ok: false, reason: `${ITEMS[key].name} is not poisonous.` };
    counts[key] = q as number;
    strength += Math.abs(herb.power) * (q as number);
    n += q as number;
  }
  if (n === 0) return { ok: false, reason: "Choose the poisons first." };
  if (n > POISONING.maxHerbs) return { ok: false, reason: `At most ${POISONING.maxHerbs} at once.` };
  return { ok: true, counts, strength: coatStrength(strength) };
}

/** Why this piece cannot be coated with poison, or null. Runes and poison never share a weapon; gloves take no runes, so they always can. */
export function poisonBlock(piece: { kind: string; poison: number; signature?: string | null }): string | null {
  if (!(POISONING.kinds as string[]).includes(piece.kind)) return "Only weapons, bows, staves and gloves take poison.";
  if (piece.poison >= POISONING.maxStrength) return `It holds the most poison already: ${POISONING.maxStrength}.`;
  if (piece.signature) return "Signed pieces cannot be poisoned.";
  return null;
}

export function poisonChance(alchemy: number, strength: number) {
  const raw = Math.floor((alchemy * POISONING.chanceFactor) / Math.max(1, strength));
  return Math.min(POISONING.chanceMax, Math.max(POISONING.chanceMin, raw));
}

export const poisonLevel = (strength: number) => Math.floor(strength / POISONING.levelDivisor);

/** The piece after one more coat: its whole poison, and its level with that poison instead of the old one. */
export function coated(piece: { poison: number; level: number }, strength: number) {
  const poison = Math.min(POISONING.maxStrength, piece.poison + strength);
  return { poison, level: piece.level - poisonLevel(piece.poison) + poisonLevel(poison) };
}

/** What poison burns on a landed blow, ignoring defense: anything from 1 to its whole strength. */
export const poisonDamage = (strength: number, rng: { int: (min: number, max: number) => number }) => (strength > 0 ? rng.int(1, Math.max(1, Math.floor(strength))) : 0);

/** Poison on worn, unbroken weapons and gloves. */
export function wornPoison(gear: { kind: string; equipped: boolean; durability: number; poison?: number }[]) {
  return gear.reduce((sum, g) => (g.equipped && g.durability > 0 && (g.poison ?? 0) > 0 ? sum + (g.poison ?? 0) : sum), 0);
}
