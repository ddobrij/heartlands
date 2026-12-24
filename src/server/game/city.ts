// City rules. Pure functions, easy to test.

import { CITY } from "@/content/city";
import { ITEMS, isItemKey, type ItemKey } from "@/content/items";
import { unsignedPower } from "./runes";

/** What the pawnshop pays for one item: price × (1 + Trading / 100), at least 1. */
export function pawnPrice(item: ItemKey, trading: number) {
  return Math.max(1, Math.floor(ITEMS[item].price * (1 + trading / 100)));
}

/** Gold for one point of power: less for forged and carved gear (a recipe marks gear made at a workshop). */
function pricePerPower({ kind, recipe }: { kind?: string; recipe?: unknown }) {
  if (!recipe) return CITY.gearPricePerPower;
  if (kind === "bow" || kind === "staff") return CITY.madePricePerPower[kind];
  return kind === "weapon" || kind === "armor" || kind === "shield" ? CITY.madePricePerPower.ore : CITY.gearPricePerPower;
}

/** What the pawnshop pays for a piece of gear. A signature adds nothing: its power boost is taken off first,
 *  or signing strong gear and selling it would bring more than the runes cost. */
export function gearPawnPrice(piece: { power: number; signature?: string | null; kind?: string; recipe?: unknown }, trading: number) {
  const power = unsignedPower(piece);
  return Math.max(1, Math.floor(power * pricePerPower(piece) * (1 + trading / 100)));
}

/** Chance (%) of +1 Trading after a sale. */
export function tradingUpChance(skill: number) {
  return skill >= CITY.tradingMax ? 0 : CITY.tradingUpFactor / Math.max(1, skill);
}

/** Chance (%) of +1 Trading after a deal between heroes. */
export function dealUpChance(skill: number, side: "seller" | "buyer") {
  return skill >= CITY.tradingMax ? 0 : Math.min(100, CITY.dealUpFactor[side] / Math.max(1, skill));
}

/** Does a deal count for Trading? `worth` is what the pawnbroker gives for the goods without the Trading bonus. */
export const dealCounts = (worth: number, price: number) => worth >= CITY.dealMinWorth && price >= worth;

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
