import { describe, expect, it } from "vitest";
import { LOOT_ARTIFACTS, isRareGearName, itemLevel, lootChance } from "@/content/loot";
import { ITEMS, type ItemDef } from "@/content/items";
import { RECIPES } from "@/content/jewels";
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

  it("hearts, souls and dragon parts drop at their own level", () => {
    expect(itemLevel("soul_of_a_demon")).toBe(50);
    expect(itemLevel("dragon_paw")).toBe(50);
    expect(itemLevel("heart_of_a_demon")).toBe(35);
    expect(itemLevel("heart_of_a_phoenix")).toBe(42);
    for (const k of ["soul_of_an_angel", "heart_of_a_unicorn", "dragon_tongue"] as const) expect(LOOT_ARTIFACTS).toContain(k);
    expect(RECIPES.find((r) => r.make === "soul_of_a_phoenix")?.parts).toEqual({ heart_of_a_phoenix: 5 });
  });

  it("the chance is √Ripper %", () => {
    expect(lootChance(100)).toBe(10);
    expect(lootChance(300)).toBeCloseTo(17.32);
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

  it("found gear has power level × 5: at most 250 from a level-50 monster", () => {
    for (let k = 0; k < 9; k++) {
      // weight roll → gear side, then the kind, then the highest level.
      const answers = [1, k, 50];
      const rng = { int: () => answers.shift() ?? 0, chance: () => true };
      const f = rollWildLoot(50, rng, 100);
      expect(f && "gear" in f && { power: f.gear.power, level: f.gear.level }).toEqual({ power: 250, level: 50 });
    }
  });

  it("a level-1 monster drops gear of level 1 at most", () => {
    const f = rollWildLoot(1, low, 100);
    expect(f && "gear" in f && f.gear.level).toBe(1);
  });

  it("drops any thing up to the monster's level, from many kinds", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const rng = { int: (min: number, max: number) => min + ((i * 7919) % (max - min + 1)), chance: () => true };
      const f = rollWildLoot(40, rng, 100);
      if (f && "item" in f) {
        expect(itemLevel(f.item)).toBeLessThanOrEqual(40);
        seen.add(f.item);
      }
    }
    expect(seen.size).toBeGreaterThan(20);
    const tier = LOOT_ARTIFACTS.filter((k) => (ITEMS[k] as ItemDef).wear?.level === 41);
    expect(tier.length).toBeGreaterThanOrEqual(5);
  });
});

describe("rare gear finds", () => {
  it("Gnome's Pickaxe falls from level 50 monsters, with its worn bonuses, never earlier", () => {
    const last = { int: (min: number, max: number) => max, chance: () => true };
    // weight roll picks the artifact side (max), then the last entry of the list is the pickaxe.
    const f = rollWildLoot(50, last, 100);
    expect(f && "gear" in f && f.gear).toMatchObject({ name: "Gnome's Pickaxe", kind: "weapon", power: 11, level: 50, bonus: { mining: 11, delving: 11 } });
    expect(isRareGearName("Gnome's Pickaxe")).toBe(true);
    for (let i = 0; i < 300; i++) {
      const rng = { int: (min: number, max: number) => min + ((i * 7919) % (max - min + 1)), chance: () => true };
      const g = rollWildLoot(49, rng, 100);
      if (g && "gear" in g) expect(g.gear.name).not.toBe("Gnome's Pickaxe");
    }
  });
});
