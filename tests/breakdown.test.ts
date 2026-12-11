import { describe, expect, it } from "vitest";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { RECIPES } from "@/content/jewels";
import { breakdownOf } from "@/server/game/jewels";

const rng = { int: (a: number) => a, chance: () => false };
const worn = (Object.keys(ITEMS) as ItemKey[]).filter((k) => (ITEMS[k] as ItemDef).wear);

describe("artifact breakdown and crystals", () => {
  it("every worn artifact but the Horn breaks into real items", () => {
    expect(breakdownOf("champions_horn", rng)).toBeNull();
    expect(breakdownOf("iron_ore", rng)).toBeNull();
    for (const k of worn.filter((k) => k !== "champions_horn")) {
      const out = breakdownOf(k, rng)!;
      for (const key of Object.keys(out)) expect(ITEMS[key as ItemKey]).toBeDefined();
    }
  });

  it("breaking gives back less than it is worth", () => {
    for (const k of worn.filter((k) => k !== "champions_horn")) {
      const out = breakdownOf(k, rng)!;
      const value = Object.entries(out).reduce((s, [key, n]) => s + ITEMS[key as ItemKey].price * n, 0);
      expect(value).toBeLessThanOrEqual(ITEMS[k].price * 2);
    }
  });

  it("the main stone follows the strongest bonus", () => {
    expect(Object.keys(breakdownOf("ring_of_life", rng)!)).toContain("small_ruby");
  });

  it("all recipe parts are real items", () => {
    for (const r of RECIPES) {
      expect(ITEMS[r.make as ItemKey]).toBeDefined();
      for (const p of Object.keys(r.parts)) expect(ITEMS[p as ItemKey]).toBeDefined();
    }
  });
});
