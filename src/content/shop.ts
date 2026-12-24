// The Herbalist's Stall: simple herbs, weak elixirs and one weak poison,
// several times dearer than making them yourself. A daily limit per hero.

import { ITEMS, type ItemKey } from "./items";
import type { ElixirPart } from "./alchemy";

export const SHOP = {
  /** Price = item price × this. */
  herbMarkup: 3,
  /** Elixir price = its points (Life, Mana, …) × this. */
  elixirGoldPerPoint: 1.5,
};

export type ShopGood =
  | { key: string; kind: "item"; item: ItemKey; perDay: number }
  | { key: string; kind: "elixir"; name: string; stats: Partial<Record<ElixirPart, number>>; perDay: number };

export const SHOP_GOODS: ShopGood[] = [
  { key: "shepherds_purse", kind: "item", item: "shepherds_purse", perDay: 20 },
  { key: "marsh_arnica", kind: "item", item: "marsh_arnica", perDay: 20 },
  { key: "wild_mint", kind: "item", item: "wild_mint", perDay: 20 },
  { key: "wild_hops", kind: "item", item: "wild_hops", perDay: 20 },
  { key: "milkvetch", kind: "item", item: "milkvetch", perDay: 20 },
  { key: "yarrow", kind: "item", item: "yarrow", perDay: 10 },
  { key: "sweet_flag", kind: "item", item: "sweet_flag", perDay: 10 },
  { key: "hemlock", kind: "item", item: "hemlock", perDay: 10 },
  { key: "weak_healing", kind: "elixir", name: "Weak healing elixir", stats: { life: 20 }, perDay: 10 },
  { key: "small_healing", kind: "elixir", name: "Small healing elixir", stats: { life: 40 }, perDay: 10 },
  { key: "strong_healing", kind: "elixir", name: "Strong healing elixir", stats: { life: 80 }, perDay: 10 },
  { key: "weak_mana", kind: "elixir", name: "Weak mana elixir", stats: { mana: 20 }, perDay: 10 },
  { key: "small_mana", kind: "elixir", name: "Small mana elixir", stats: { mana: 40 }, perDay: 10 },
  { key: "strong_mana", kind: "elixir", name: "Strong mana elixir", stats: { mana: 80 }, perDay: 10 },
  { key: "weak_travellers", kind: "elixir", name: "Weak traveller's elixir", stats: { stamina: 20 }, perDay: 10 },
  { key: "travellers", kind: "elixir", name: "Traveller's elixir", stats: { stamina: 30 }, perDay: 10 },
  { key: "strong_travellers", kind: "elixir", name: "Strong traveller's elixir", stats: { stamina: 80 }, perDay: 10 },
];

export const goodName = (g: ShopGood) => (g.kind === "item" ? ITEMS[g.item].name : g.name);
