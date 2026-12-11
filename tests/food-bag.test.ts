import { describe, expect, it } from "vitest";
import { foodOf, foodText } from "@/content/food";
import { BAG, bagSize } from "@/content/bag";
import { NATURE, regrowSeconds } from "@/content/nature";
import { ITEMS } from "@/content/items";

describe("eating", () => {
  it("herbs give their own power, poison hurts for its strength, nuts feed for their oil", () => {
    expect(foodOf("nightshade")?.poison).toBe(30);
    expect(foodOf("walnut")?.life).toBe(20);
    expect(foodOf("rat_pelt")).toBeNull();
    for (const [key, d] of Object.entries(ITEMS)) {
      const f = foodOf(key);
      if ("herb" in d || "nut" in d) expect(f).not.toBeNull();
      if (f) expect(foodText(f)).not.toBe("");
    }
  });
});

describe("bag size", () => {
  it("grows with the class", () => {
    expect(bagSize({ heroClass: null, mastery: null })).toBe(BAG.commoner);
    expect(bagSize({ heroClass: "druid", mastery: null })).toBe(BAG.classed);
    expect(bagSize({ heroClass: "druid", mastery: "lich" })).toBe(BAG.mastery);
    expect([BAG.commoner, BAG.classed, BAG.mastery]).toEqual([50, 100, 150]);
  });
});

describe("regrowth", () => {
  it("herbs in 10 minutes, trees in 25, faster with skill down to half", () => {
    expect(regrowSeconds("herbs", 0)).toBe(600);
    expect(regrowSeconds("wood", 0)).toBe(1500);
    expect(regrowSeconds("herbs", NATURE.regrowSkillMax)).toBe(300);
    expect(regrowSeconds("wood", 1000)).toBe(750);
    expect(regrowSeconds("herbs", 150)).toBeLessThan(regrowSeconds("herbs", 10));
  });
});
