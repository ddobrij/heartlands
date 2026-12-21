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
    const base = { maxStamina: 60, staminaBonus: 0 };
    expect(bagSize({ heroClass: null, mastery: null, ...base })).toBe(BAG.commoner);
    expect(bagSize({ heroClass: "druid", mastery: null, ...base })).toBe(BAG.classed);
    expect(bagSize({ heroClass: "druid", mastery: "lich", ...base })).toBe(BAG.mastery);
    expect([BAG.commoner, BAG.classed, BAG.mastery]).toEqual([50, 100, 200]);
  });
  it("grows by every point of stamina raised with stat points, not by gear", () => {
    expect(bagSize({ heroClass: null, mastery: null, maxStamina: 175, staminaBonus: 0 })).toBe(50 + 115);
    expect(bagSize({ heroClass: "druid", mastery: "lich", maxStamina: 195, staminaBonus: 20 })).toBe(200 + 115);
    expect(bagSize({ heroClass: null, mastery: null, maxStamina: 40, staminaBonus: -20 })).toBe(50);
  });
});

describe("regrowth", () => {
  it("herbs in 10 minutes, trees in 25, whatever the skill", () => {
    expect(regrowSeconds("herbs", 0)).toBe(600);
    expect(regrowSeconds("wood", 0)).toBe(1500);
    // Herbalism speeds up only the regrowth of herbs: each point above 10 takes 0.5% off the time, at least a minute.
    expect(regrowSeconds("herbs", 10)).toBe(600);
    expect(regrowSeconds("herbs", 11)).toBe(597);
    expect(regrowSeconds("herbs", 12)).toBe(594);
    expect(regrowSeconds("herbs", 13)).toBe(591);
    expect(regrowSeconds("herbs", 100)).toBe(382);
    expect(regrowSeconds("herbs", 467)).toBeGreaterThan(60);
    expect(regrowSeconds("herbs", 468)).toBe(60);
    expect(regrowSeconds("herbs", 1000)).toBe(NATURE.herbRegrowMinSeconds);
    expect(regrowSeconds("herbs", 2000)).toBe(60);
    expect(regrowSeconds("wood", 1000)).toBe(1500);
  });
});
