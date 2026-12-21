// Where each thing comes from, for the item cards in the library and the bag.
// Every line is a fixed English phrase plus names, so each part is translated on its own.

import { ITEMS, type ItemDef, type ItemKey } from "./items";
import { MONSTERS } from "./monsters";
import { GEMS, HERBS, WOODS, CATCH, NUTS } from "./nature";
import { RECIPES } from "./jewels";
import { LOOT_ARTIFACTS, itemLevel } from "./loot";
import { SHOP_GOODS } from "./shop";
import { BOSS, TOURNAMENT } from "./arena";

export type Source = { what: string; names?: string[] };

const def = (k: string) => (ITEMS as Record<string, ItemDef>)[k];
const name = (k: string) => def(k)?.name ?? k;

/** The next smaller gem of the same stone. */
function smallerGem(key: string): string | null {
  const g = def(key)?.gem;
  if (!g || g.size === 0) return null;
  const k = Object.keys(ITEMS).find((o) => def(o).gem?.stone === g.stone && def(o).gem?.size === g.size - 1);
  return k ?? null;
}

export function itemSources(key: string): Source[] {
  const d = def(key);
  if (!d) return [];
  const out: Source[] = [];
  const drops = Object.values(MONSTERS)
    .flatMap((m) => ((m as { drops?: { item: string; chance: number }[] }).drops ?? []).filter((x) => x.item === key).map((x) => `${m.name} ${x.chance}%`));
  if (drops.length) out.push({ what: "Drops from:", names: drops });
  if (d.metal && d.metal.kind !== "any") out.push({ what: "Dug in ore mines." });
  if (key === "adamant_ingot") out.push({ what: "Smelted at the Weaponsmith's Forge from one of every ore." });
  if (GEMS.some((g) => g.item === key)) out.push({ what: "Dug in gem mines." });
  const small = smallerGem(key);
  if (small) out.push({ what: "Made at the Jeweller from 5 of:", names: [name(small)] });
  for (const recipe of RECIPES.filter((r) => r.make === key))
    out.push({ what: "Made at the Jeweller from:", names: Object.entries(recipe.parts).map(([k, n]) => `${n} ${name(k)}`) });
  const herb = HERBS.find((h) => h.item === key);
  if (herb) out.push({ what: herb.minDistance > 0 ? `Picked on meadows from ${herb.minDistance} steps out, and now and then in any herb glade.` : "Picked on meadows and in herb glades." });
  if (NUTS.includes(key as ItemKey)) out.push({ what: "Gathered in the Nut Grove." });
  else {
    const wood = WOODS.find((w) => w.item === key);
    if (wood) out.push({ what: wood.minDistance > 0 ? `Chopped from trees from ${wood.minDistance} steps out.` : "Chopped from trees and in groves." });
  }
  const fish = CATCH.find((c) => c.item === key);
  if (fish) out.push({ what: fish.minSkill > 0 ? `Caught in the Brightwater from Fishing ${fish.minSkill}.` : "Caught in the Brightwater." });
  if (key.startsWith("rune_") && key !== "rune_stone") out.push({ what: "Carved at the Jeweller from a Rune Stone." });
  if (key.startsWith("scroll_")) out.push({ what: "A rare drop from wild monsters." });
  if (SHOP_GOODS.some((g) => g.kind === "item" && g.item === key)) out.push({ what: "Sold at the Herbalist's Stall." });
  if (key === "arrow") out.push({ what: "Made from wood at the Bowyer's Workshop." });
  if (key === BOSS.killerItem) out.push({ what: "For the killing blow on the Horned Champion." });
  if (key === TOURNAMENT.trophy) out.push({ what: "For winning a tournament at the Proving Grounds." });
  if (LOOT_ARTIFACTS.includes(key as ItemKey)) out.push({ what: `A lucky find on wild monsters from level ${itemLevel(key as ItemKey)}.` });
  return out;
}
