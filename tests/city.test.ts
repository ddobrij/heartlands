import { describe, expect, it } from "vitest";
import { CITY } from "@/content/city";
import { ITEMS } from "@/content/items";
import { checkCounts, gearPawnPrice, pawnPrice, positiveInt, tradingUpChance } from "@/server/game/city";

describe("pawnshop", () => {
  it("pays more with more Trading", () => {
    expect(pawnPrice("iron_ore", 10)).toBe(11);
    expect(pawnPrice("iron_ore", 100)).toBe(20);
    expect(pawnPrice("rat_pelt", 0)).toBe(2);
    expect(gearPawnPrice({ power: 10 }, 10)).toBe(33);
    // A signature (+50% power here) adds nothing to the price.
    expect(gearPawnPrice({ power: 15, signature: "OLD KING" }, 10)).toBe(33);
  });

  it("every item has a price", () => {
    for (const item of Object.values(ITEMS)) expect(item.price).toBeGreaterThan(0);
  });

  it("Trading grows slower when high", () => {
    expect(tradingUpChance(10)).toBe(2);
    expect(tradingUpChance(100)).toBe(0.2);
    expect(tradingUpChance(CITY.tradingMax)).toBe(0);
  });
});

describe("checking input", () => {
  it("whole positive numbers only", () => {
    expect(positiveInt(5)).toBe(5);
    expect(positiveInt(0)).toBeNull();
    expect(positiveInt(-2)).toBeNull();
    expect(positiveInt(1.5)).toBeNull();
    expect(positiveInt("5")).toBeNull();
    expect(positiveInt(2_000_000)).toBeNull();
  });

  it("item counts", () => {
    expect(checkCounts({ rat_pelt: 2, copper_ore: 0 })).toEqual({ ok: true, counts: { rat_pelt: 2 }, total: 2 });
    expect(checkCounts(undefined)).toEqual({ ok: true, counts: {}, total: 0 });
    expect(checkCounts({ gold_bar: 1 }).ok).toBe(false);
    expect(checkCounts({ rat_pelt: -1 }).ok).toBe(false);
    expect(checkCounts({ __proto__: 1 }).ok).toBe(true);
  });
});
