import { describe, expect, it } from "vitest";
import { LOOT_ARTIFACTS, itemLevel, lootChance } from "@/content/loot";
import { ITEMS, type ItemDef } from "@/content/items";
import { rollWildLoot } from "@/server/game/combat";

const top = { int: (_: number, max: number) => max, chance: () => true };
const low = { int: (min: number) => min, chance: () => true };
const never = { int: (min: number) => min, chance: () => false };

describe("wild loot", () => {
  it("great gems are level 50, tiny ones 8", () => {
    expect(itemLevel("great_diamond")).toBe(50);
    expect(itemLevel("great_topaz")).toBe(50);
    expect(itemLevel("tiny_ruby")).toBe(8);
    expect(itemLevel("starsteel_band")).toBe(50);
  });

  it("the chance is 2 × √Ripper %", () => {
    expect(lootChance(100)).toBe(20);
    expect(lootChance(10)).toBeCloseTo(6.32);
    expect(rollWildLoot(50, never, 100)).toBeNull();
  });

  it("never drops anything above the monster's level", () => {
    for (let level = 1; level <= 75; level++) {
      const rolls = [top, low, { int: (min: number, max: number) => Math.floor((min + max) / 2), chance: () => true }];
      for (const rng of rolls) {
        const f = rollWildLoot(level, rng, 100);
        if (!f) continue;
        if ("item" in f) expect(itemLevel(f.item)).toBeLessThanOrEqual(level);
        else expect(f.gear.level).toBeLessThanOrEqual(level);
      }
    }
    expect(LOOT_ARTIFACTS.length).toBeGreaterThan(20);
    // Herbs, fish, ore, wood and nuts are gathered, never dropped.
    for (const k of LOOT_ARTIFACTS) {
      const d = ITEMS[k] as ItemDef;
      expect(d.herb || d.metal || d.wood || d.nut).toBeFalsy();
    }
    expect(LOOT_ARTIFACTS).toContain("rune_a");
    expect(LOOT_ARTIFACTS).toContain("great_diamond");
    expect(LOOT_ARTIFACTS.filter((k) => itemLevel(k) <= 10)).not.toContain("great_diamond");
  });

  it("a level-1 monster drops gear of level 1 at most", () => {
    const f = rollWildLoot(1, low, 100);
    expect(f && "gear" in f && f.gear.level).toBe(1);
  });

  it("mostly drops things close to the monster's level, from many kinds", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const rng = { int: (min: number, max: number) => min + ((i * 7919) % (max - min + 1)), chance: () => true };
      const f = rollWildLoot(40, rng, 100);
      if (f && "item" in f) {
        expect(itemLevel(f.item)).toBeGreaterThanOrEqual(25);
        seen.add(f.item);
      }
    }
    expect(seen.size).toBeGreaterThan(20);
    const tier = LOOT_ARTIFACTS.filter((k) => (ITEMS[k] as ItemDef).wear?.level === 40);
    expect(tier.length).toBeGreaterThanOrEqual(5);
  });
});
