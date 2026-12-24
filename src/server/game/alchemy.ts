import { healTo } from "./regen";
import { ALCHEMY, ELIXIR_LABEL, ELIXIR_PARTS, type ElixirPart } from "@/content/alchemy";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";

export type ElixirStats = Record<ElixirPart, number>;
export type Ingredients = Partial<Record<ItemKey, number>>;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Herbs and fish that can go into the pot. */
export function isIngredient(key: string): key is ItemKey {
  return Object.hasOwn(ITEMS, key) && !!(ITEMS[key as ItemKey] as ItemDef).herb;
}

/** Checks a { item: count } choice from the browser. */
export function checkIngredients(raw: unknown): { ok: true; items: Ingredients; count: number } | { ok: false; reason: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, reason: "Choose some herbs." };
  const items: Ingredients = {};
  let count = 0;
  for (const [key, n] of Object.entries(raw)) {
    if (!isIngredient(key)) return { ok: false, reason: "That does not go into an elixir." };
    if (!Number.isInteger(n) || (n as number) < 0) return { ok: false, reason: "Odd amount." };
    if ((n as number) > 0) {
      items[key] = n as number;
      count += n as number;
    }
  }
  if (count === 0) return { ok: false, reason: "Choose some herbs." };
  if (count > ALCHEMY.maxIngredients) return { ok: false, reason: `At most ${ALCHEMY.maxIngredients} ingredients at once.` };
  return { ok: true, items, count };
}

/** What the brew would give, and how much poison is in the pot. */
export function brewResult(items: Ingredients) {
  const stats: ElixirStats = { life: 0, mana: 0, attack: 0, defense: 0, stamina: 0 };
  let poison = 0;
  for (const [key, n] of Object.entries(items) as [ItemKey, number][]) {
    const herb = (ITEMS[key] as ItemDef).herb;
    if (!herb) continue;
    if (herb.kind === "poison") poison += Math.abs(herb.power) * n;
    else stats[herb.kind] += herb.power * ALCHEMY.brewFactor * n;
  }
  return { stats, poison };
}

export function brewChance(skill: number, count: number) {
  return clamp(Math.ceil((skill * ALCHEMY.successPerSkill) / count), ALCHEMY.successMin, ALCHEMY.successMax);
}

export function brewSkillUpChance(skill: number, count: number) {
  if (skill >= ALCHEMY.maxSkill) return 0;
  return Math.min(ALCHEMY.skillUpMax, Math.round(((count * ALCHEMY.skillUpPerIngredient) / Math.max(1, skill)) * 100) / 100);
}

/** Success (%) of a poison vial: like poisoning a weapon, harder for stronger poison. */
export function vialChance(skill: number, poison: number) {
  return clamp(Math.floor((skill * 20) / Math.max(1, poison)), 10, 90);
}

/** "Elixir [Life 20 · Mana 10]" or "Poison Vial [−300]". */
export function elixirName(e: ElixirStats & { poison?: number }) {
  if ((e.poison ?? 0) > 0) return `Poison Vial [−${e.poison}]`;
  const parts = ELIXIR_PARTS.filter((p) => e[p] > 0).map((p) => `${ELIXIR_LABEL[p]} ${e[p]}`);
  return `Elixir [${parts.join(" · ")}]`;
}

/** What the pawnshop pays for one elixir or vial: like for everything else, Trading adds its percent. */
export function elixirPrice(e: ElixirStats & { poison?: number }, trading = 0) {
  const gold = ELIXIR_PARTS.reduce((s, p) => s + e[p], 0) * ALCHEMY.goldPerPoint + (e.poison ?? 0) * ALCHEMY.goldPerPoison;
  return Math.max(1, Math.floor(gold * (1 + trading / 100)));
}

/** What drinking does: new health, mana, stamina and buffs. */
export function drinkEffect(
  c: { hp: number; maxHp: number; mana: number; maxMana: number; stamina: number; maxStamina: number; buffAttack: number; buffDefense: number },
  e: ElixirStats,
) {
  return {
    hp: healTo(c.hp, c.maxHp, e.life),
    mana: Math.min(c.maxMana, c.mana + e.mana),
    stamina: Math.min(c.maxStamina, c.stamina + e.stamina),
    buffAttack: Math.min(ALCHEMY.maxBuff, c.buffAttack + e.attack),
    buffDefense: Math.min(ALCHEMY.maxBuff, c.buffDefense + e.defense),
  };
}
