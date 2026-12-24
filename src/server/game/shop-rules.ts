// Herbalist's Stall prices and daily counts: pure functions.

import { ELIXIR_PARTS } from "@/content/alchemy";
import { ITEMS } from "@/content/items";
import { SHOP, type ShopGood } from "@/content/shop";

export type ShopBought = { day: string; n: Record<string, number> };

export const elixirStats = (g: Extract<ShopGood, { kind: "elixir" }>) => Object.fromEntries(ELIXIR_PARTS.map((p) => [p, g.stats[p] ?? 0])) as Record<(typeof ELIXIR_PARTS)[number], number>;

export function goodPrice(g: ShopGood) {
  return g.kind === "item" ? ITEMS[g.item].price * SHOP.herbMarkup : Math.floor(ELIXIR_PARTS.reduce((s, p) => s + (g.stats[p] ?? 0), 0) * SHOP.elixirGoldPerPoint);
}

/** Today's counts (an old day counts as nothing bought). */
export function boughtToday(value: unknown, day: string): Record<string, number> {
  const v = value as ShopBought | null;
  return v && v.day === day ? v.n : {};
}

