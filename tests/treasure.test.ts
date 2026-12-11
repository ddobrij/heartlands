import { describe, expect, it } from "vitest";
import { TREASURE } from "@/content/treasure";
import { digTreasure, findChance } from "@/server/game/treasure";

const rng = (chances: boolean[], n = 5) => ({ int: (min: number, max: number) => Math.min(max, Math.max(min, n)), chance: () => chances.shift() ?? false });

describe("treasure hunting", () => {
  it("finds more often with more skill, up to a limit", () => {
    expect(findChance(10)).toBe(15);
    expect(findChance(40)).toBeGreaterThan(findChance(10));
    expect(findChance(10_000)).toBe(TREASURE.findMax);
  });

  it("digs up gold, a thing, or nothing", () => {
    // order of rolls: find, skill up (only after a find), thing
    expect(digTreasure(10, rng([true, false, false]))).toEqual({ gold: 5, item: null, skillUp: false });
    expect(digTreasure(10, rng([true, true, true], 0)).item).toBe(TREASURE.things[0]);
    expect(digTreasure(10, rng([false, true]))).toEqual({ gold: 0, item: null, skillUp: false });
  });

  it("gold grows with skill", () => {
    const big = digTreasure(100, rng([true, false, false], 999));
    expect(big.gold).toBe(3 + 20);
  });
});
