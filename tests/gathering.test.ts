import { describe, expect, it } from "vitest";
import { GATHERING, ORES, digCooldown } from "@/content/gathering";
import { ITEMS } from "@/content/items";
import type { Rng } from "@/server/game/combat";
import { mineChance, mineOre, prospect, skillUpChance, skillUpXp } from "@/server/game/gathering";

const top: Rng = { int: (_min, max) => max, chance: () => true };
const bottom: Rng = { int: (min) => min, chance: () => false };

describe("prospecting", () => {
  it("finds 0 to skill gold", () => {
    expect(prospect(10, top)).toMatchObject({ found: true, gold: 10 });
    expect(prospect(250, top)).toMatchObject({ found: true, gold: 250 });
    expect(prospect(10, bottom)).toEqual({ found: false, gold: 0, skillUp: false });
  });
});

describe("mining", () => {
  it("success chance grows with skill, capped", () => {
    expect(mineChance(10)).toBe(10);
    expect(mineChance(500)).toBe(100);
    expect(mineChance(49)).toBe(49);
    expect(mineChance(50)).toBe(50);
    expect(mineChance(99)).toBe(50);
    expect(mineChance(100)).toBe(100);
  });

  it("the rest between digs shrinks only after skill 100", () => {
    expect(digCooldown(10)).toBe(30);
    expect(digCooldown(100)).toBe(30);
    expect(digCooldown(144)).toBe(18);
    expect(digCooldown(300)).toBe(13);
  });

  it("misses give nothing", () => {
    expect(mineOre(10, bottom)).toEqual({ found: false, ore: null, skillUp: false });
  });

  it("any ore can come out at any skill", () => {
    // Top roll picks the last ore of the full list, even for a beginner.
    expect(mineOre(10, top).ore).toBe(ORES[ORES.length - 1].item);
    expect(mineOre(200, top).ore).toBe(ORES[ORES.length - 1].item);
  });

  it("every ore is a real item with a metal", () => {
    for (const o of ORES) expect(ITEMS[o.item]).toHaveProperty("metal");
  });
});

describe("skill growth", () => {
  it("is fast at first, slow later", () => {
    expect(skillUpChance(10)).toBe(10);
    expect(skillUpChance(100)).toBe(1);
    expect(skillUpChance(GATHERING.maxSkill)).toBe(0);
  });

  it("gives experience", () => {
    expect(skillUpXp(11)).toBe(1100);
    expect(skillUpXp(91)).toBe(9100);
  });
});
