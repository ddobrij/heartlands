import { describe, expect, it } from "vitest";
import { TREASURE, TREASURE_MAP, TREASURE_MAPS } from "@/content/treasure";
import { ITEMS, type ItemDef } from "@/content/items";
import { CITY_DEFS, type CityKey } from "@/content/world";
import { digTreasure, findChance, openTreasure, treasureMapTile } from "@/server/game/treasure";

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

describe("treasure maps", () => {
  const real = { int: (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1)), chance: (p: number) => Math.random() * 100 < p };

  it("every city sells one, dearer the farther it is, with things only up to level 50 and no one-of-a-kind artifacts", () => {
    const keys = Object.keys(CITY_DEFS) as CityKey[];
    const far = (k: CityKey) => Math.max(Math.abs(CITY_DEFS[k].x), Math.abs(CITY_DEFS[k].y));
    const byDistance = [...keys].sort((a, b) => far(a) - far(b));
    for (let i = 1; i < byDistance.length; i++) {
      expect(TREASURE_MAPS[byDistance[i]].price).toBeGreaterThanOrEqual(TREASURE_MAPS[byDistance[i - 1]].price);
    }
    for (const k of keys) {
      const { metals, specials } = TREASURE_MAPS[k];
      expect(metals.length).toBeGreaterThan(0);
      expect(specials.length).toBeGreaterThan(0);
      for (const item of [...metals, ...specials]) {
        const def: ItemDef = ITEMS[item];
        expect(def, item).toBeDefined();
        expect(def.wear?.level ?? 50).toBeLessThanOrEqual(50);
        expect(["heartstone", "star_of_heaven", "ring_of_fair_balance"]).not.toContain(item);
      }
    }
  });

  it("puts the cross 5–20 steps from the city on a tile you may dig", () => {
    for (const k of Object.keys(CITY_DEFS) as CityKey[]) {
      for (let n = 0; n < 50; n++) {
        const t = treasureMapTile(k, real, (x, y) => Math.abs(x + y) % 2 === 0)!;
        const d = Math.max(Math.abs(t.x - CITY_DEFS[k].x), Math.abs(t.y - CITY_DEFS[k].y));
        expect(d).toBeGreaterThanOrEqual(TREASURE_MAP.minSteps);
        expect(d).toBeLessThanOrEqual(TREASURE_MAP.maxSteps);
        expect(Math.abs(t.x + t.y) % 2).toBe(0);
      }
    }
  });

  it("the chest holds ½–2 × the price in gold and one thing of that city", () => {
    for (let n = 0; n < 300; n++) {
      const chest = openTreasure("frostgate", real);
      expect(chest.gold).toBeGreaterThanOrEqual(5_750);
      expect(chest.gold).toBeLessThanOrEqual(23_000);
      expect([...TREASURE_MAPS.frostgate.metals, ...TREASURE_MAPS.frostgate.specials]).toContain(chest.item);
    }
    // metals unless the 80% roll fails
    expect(TREASURE_MAPS.hearthmere.metals).toContain(openTreasure("hearthmere", rng([true])).item);
    expect(TREASURE_MAPS.hearthmere.specials).toContain(openTreasure("hearthmere", rng([false], 0)).item);
  });
});
