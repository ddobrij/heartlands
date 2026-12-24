import { describe, expect, it } from "vitest";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { JEWELS } from "@/content/jewels";
import { ALCHEMY } from "@/content/alchemy";
import { CITY } from "@/content/city";
import { ALL_ORES } from "@/content/smithing";
import { brewResult } from "@/server/game/alchemy";
import { gearPawnPrice } from "@/server/game/city";
import { ARTIFACTS, meltChoice, wearOf } from "@/server/game/jewels";
import { gearPower } from "@/server/game/smithing";

// Making things and selling them to the pawnbroker leaves a few percent at most, even at the best chance (90%).
const BEST = 0.9;
const keys = Object.keys(ITEMS) as ItemKey[];
const def = (k: ItemKey) => ITEMS[k] as ItemDef;
const mean = (list: ItemKey[]) => list.reduce((s, k) => s + def(k).price, 0) / list.length;

describe("melting three alike", () => {
  it("brings 1% more on average, or less when nothing so dear is open", () => {
    for (const skill of [10, 50, 100, 300])
      for (const k of ARTIFACTS) {
        const { cheap, dear, dearChance, target } = meltChoice(k, skill);
        expect(cheap.length, k).toBeGreaterThan(0);
        expect(dearChance).toBeGreaterThanOrEqual(0);
        expect(dearChance).toBeLessThanOrEqual(100);
        const got = dear.length ? mean(cheap) + (dearChance / 100) * (mean(dear) - mean(cheap)) : mean(cheap);
        if (dear.length) expect(got, k).toBeCloseTo(def(k).price * 3 * (1 + JEWELS.meltProfit / 100), 6);
        else expect(got, k).toBeLessThanOrEqual(target);
        for (const out of [...cheap, ...dear]) expect(wearOf(out)!.level).toBeLessThanOrEqual(Math.max(JEWELS.artifactMinLevel, skill / 2));
      }
  });
});

describe("workshop goods at the pawnshop", () => {
  const made = (kind: "weapon" | "armor" | "bow" | "staff", k: ItemKey, power: number) => {
    const n = 40;
    return (BEST * gearPawnPrice({ kind, recipe: { [k]: n }, power: gearPower(kind, power * n) }, 0)) / (def(k).price * n);
  };
  it("forged and carved gear leaves at most a tenth", () => {
    for (const k of keys) {
      const { metal, wood } = def(k);
      if (metal && metal.kind !== "any") expect(made(metal.kind === "attack" ? "weapon" : "armor", k, metal.power), k).toBeLessThan(1.1);
      if (wood) for (const kind of ["bow", "staff"] as const) {
        expect(made(kind, k, wood), `${kind} ${k}`).toBeGreaterThan(1);
        expect(made(kind, k, wood), `${kind} ${k}`).toBeLessThan(1.1);
      }
    }
  });
  it("found and sewn gear keeps its price", () => {
    expect(gearPawnPrice({ kind: "bow", recipe: null, power: 100 }, 0)).toBe(100 * CITY.gearPricePerPower);
    expect(gearPawnPrice({ kind: "boots", recipe: { rat_pelt: 1 }, power: 100 }, 0)).toBe(100 * CITY.gearPricePerPower);
  });
  it("an Adamant Ingot is a little dearer than its ores", () => {
    const ores = ALL_ORES.reduce((s, k) => s + def(k).price, 0);
    expect(ITEMS.adamant_ingot.price).toBeGreaterThan(ores);
    expect(ITEMS.adamant_ingot.price).toBeLessThan(ores * 1.06);
  });
  it("elixirs and vials leave a few percent; only three fish give more", () => {
    for (const k of keys) {
      const herb = def(k).herb;
      if (!herb || ["catfish", "zander", "gudgeon"].includes(k)) continue;
      const { stats, poison } = brewResult({ [k]: 1 });
      const points = Object.values(stats).reduce((a, b) => a + b, 0);
      expect((BEST * (points * ALCHEMY.goldPerPoint + poison * ALCHEMY.goldPerPoison)) / def(k).price, k).toBeLessThan(1.13);
    }
  });
});
