import { describe, expect, it } from "vitest";
import {
  levelForXp,
  totalXpForLevel,
  xpToNextLevel,
} from "@/server/game/leveling";
import { rollChance, rollInt } from "@/server/game/rng";

describe("leveling", () => {
  it("needs about level³ XP (1.5% less) for the next level", () => {
    expect(xpToNextLevel(1)).toBe(totalXpForLevel(2));
    expect(xpToNextLevel(10)).toBe(totalXpForLevel(11) - totalXpForLevel(10));
    expect(Math.abs(xpToNextLevel(10) - 1331 * 0.985)).toBeLessThan(2);
    expect(xpToNextLevel(500)).toBe(0);
  });

  it("sums XP correctly", () => {
    expect(totalXpForLevel(1)).toBe(0);
    expect(totalXpForLevel(2)).toBe(8);
    expect(totalXpForLevel(10)).toBe(2979);
    expect(totalXpForLevel(11)).toBe(4290);
    expect(totalXpForLevel(14)).toBe(10859);
  });

  it("finds the level for a given XP", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(7)).toBe(1);
    expect(levelForXp(8)).toBe(2);
    expect(levelForXp(4289)).toBe(10);
    expect(levelForXp(4290)).toBe(11);
  });

  it("rejects bad input", () => {
    expect(() => xpToNextLevel(0)).toThrow();
    expect(() => levelForXp(-5)).toThrow();
  });
});

describe("rng", () => {
  it("stays inside the range", () => {
    for (let i = 0; i < 1000; i++) {
      const n = rollInt(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });

  it("handles 0% and 100%", () => {
    expect(rollChance(0)).toBe(false);
    expect(rollChance(100)).toBe(true);
  });
});
