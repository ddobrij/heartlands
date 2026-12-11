import { describe, expect, it } from "vitest";
import { GATHERING, ORES } from "@/content/gathering";
import { ITEMS } from "@/content/items";
import type { Rng } from "@/server/game/combat";
import { emptyDigChance, mineChance, mineOre, prospect, skillUpChance, skillUpXp } from "@/server/game/gathering";

const top: Rng = { int: (_min, max) => max, chance: () => true };
const bottom: Rng = { int: (min) => min, chance: () => false };

describe("prospecting", () => {
  it("finds 1 to 100 gold", () => {
    const lucky: Rng = { int: (_min, max) => max, chance: () => false };
    expect(prospect(10, lucky)).toMatchObject({ found: true, gold: 100 });
    expect(prospect(10, bottom)).toMatchObject({ found: true, gold: 1 });
  });

  it("can find nothing, less often with more skill", () => {
    expect(prospect(10, top)).toEqual({ found: false, gold: 0, skillUp: false });
    expect(emptyDigChance(10)).toBe(63);
    expect(emptyDigChance(100)).toBe(45);
    expect(emptyDigChance(300)).toBe(GATHERING.zeroMin);
  });
});

describe("mining", () => {
  it("success chance grows with skill, capped", () => {
    expect(mineChance(10)).toBe(30);
    expect(mineChance(500)).toBe(GATHERING.mineChanceMax);
  });

  it("misses give nothing", () => {
    expect(mineOre(10, bottom)).toEqual({ found: false, ore: null, skillUp: false });
  });

  it("rare ores need more skill", () => {
    // Top roll picks the last open ore.
    expect(mineOre(10, top).ore).toBe("zinc_ore");
    expect(mineOre(25, top).ore).toBe("chromium_ore");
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
