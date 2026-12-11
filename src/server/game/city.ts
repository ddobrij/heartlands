// City rules. Pure functions, easy to test.

import { CITY } from "@/content/city";
import { ITEMS, isItemKey, type ItemKey } from "@/content/items";

/** What the pawnshop pays for one item: price × (1 + Trading / 100), at least 1. */
export function pawnPrice(item: ItemKey, trading: number) {
  return Math.max(1, Math.floor(ITEMS[item].price * (1 + trading / 100)));
}

/** What the pawnshop pays for a piece of gear. */
export function gearPawnPrice(power: number, trading: number) {
  return Math.max(1, Math.floor(power * CITY.gearPricePerPower * (1 + trading / 100)));
}

/** Chance (%) of +1 Trading after a sale. */
export function tradingUpChance(skill: number) {
  return skill >= CITY.tradingMax ? 0 : CITY.tradingUpFactor / Math.max(1, skill);
}

/** A whole positive number up to max, or null. */
export function positiveInt(value: unknown, max = 1_000_000): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= max ? value : null;
}

/** { item: count } with real items and whole positive counts, or why not. */
export function checkCounts(input: unknown): { ok: true; counts: Partial<Record<ItemKey, number>>; total: number } | { ok: false; reason: string } {
  if (input === undefined || input === null) return { ok: true, counts: {}, total: 0 };
  if (typeof input !== "object") return { ok: false, reason: "Strange items." };
  const counts: Partial<Record<ItemKey, number>> = {};
  let total = 0;
  for (const [key, n] of Object.entries(input)) {
    if (n === 0) continue;
    const count = positiveInt(n);
    if (!isItemKey(key) || count === null) return { ok: false, reason: "Strange items." };
    counts[key] = count;
    total += count;
  }
  return { ok: true, counts, total };
}
