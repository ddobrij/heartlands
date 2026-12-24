import { describe, expect, it } from "vitest";
import { foodOf, foodText } from "@/content/food";
import { BAG, bagSize, fitsInBag } from "@/content/bag";
import { NATURE, regrowSeconds, waitText } from "@/content/nature";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";
import { makeTranslator } from "@/lib/i18n/translate";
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

describe("all and Max when things go into the bag", () => {
  it("fill in the free places when there is more than fits", () => {
    expect(fitsInBag({ used: 80, size: 200 }, "rune_stone", 311)).toBe(120);
    expect(fitsInBag({ used: 80, size: 200 }, "rune_stone", 19)).toBe(19);
    expect(fitsInBag({ used: 200, size: 200 }, "rune_stone", 311)).toBe(0);
    expect(fitsInBag({ used: 230, size: 200 }, "rune_stone", 311)).toBe(0);
  });
  it("arrows take no place, so all of them fit", () => {
    expect(fitsInBag({ used: 200, size: 200 }, "arrow", 500)).toBe(500);
  });
});

describe("regrowth", () => {
  it("herbs in 10 minutes, trees in 25, both sooner with skill in the same proportion", () => {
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
    expect(regrowSeconds("herbs", 1000)).toBe(600 * NATURE.regrowMinShare);
    expect(regrowSeconds("herbs", 2000)).toBe(60);
    // Woodcutting does the same for trees.
    expect([10, 50, 100, 200, 469, 470, 2000].map((s) => regrowSeconds("wood", s))).toEqual([1500, 1227, 955, 579, 150, 150, 150]);
    for (const s of [0, 37, 150, 300, 1000]) expect(Math.abs(regrowSeconds("wood", s) - 2.5 * regrowSeconds("herbs", s))).toBeLessThan(2);
  });
});

describe("regrowth on the screen", () => {
  it("shows seconds, so a few points of Herbalism are seen", () => {
    expect(waitText(regrowSeconds("herbs", 10))).toBe("10 min");
    expect(waitText(regrowSeconds("herbs", 22))).toBe("9 min 25 s");
    expect(waitText(59)).toBe("59 s");
  });
  it("reads well in Russian and Spanish", () => {
    const ru = makeTranslator(RU);
    const es = makeTranslator(ES);
    expect(ru("grows back in 9 min 25 s")).toBe("отрастёт через 9 мин 25 с");
    expect(ru("grows back in 10 min")).toBe("отрастёт через 10 мин");
    expect(ru("grows back in 45 s")).toBe("отрастёт через 45 с");
    expect(es("grows back in 9 min 25 s")).toBe("vuelve a crecer en 9 min 25 s");
    for (const line of ["The herbs here are picked. They grow back in", "The tree here is felled. A new one grows in", "The patch is bare now. It grows back in", "The tree is down. A new one grows here in"]) {
      expect(ru(`${line} 9 min 25 s.`)).toMatch(/через 9 мин 25 с\.$/);
      expect(ru(`${line} 25 min.`)).toMatch(/через 25 мин\.$/);
      expect(ru(`${line} 45 s.`)).toMatch(/через 45 с\.$/);
      expect(es(`${line} 9 min 25 s.`)).toMatch(/en 9 min 25 s\.$/);
    }
  });
});
