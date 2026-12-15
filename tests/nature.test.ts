import { describe, expect, it } from "vitest";
import { CATCH, EYE_GEMS, GEMS, HERBS, NUT_GROVE, PATCHES, WOODS, riverX } from "@/content/nature";
import { ITEMS } from "@/content/items";
import { catchFish, chopTree, cutGem, fishWait, gatherHerb, herbChance, herbUpChance } from "@/server/game/nature";
import { worldTile } from "@/server/game/world";

const always = { int: (min: number) => min, chance: () => true };
const never = { int: (min: number) => min, chance: () => false };
const top = { int: (_: number, max: number) => max, chance: () => true };

describe("nature", () => {
  it("every gem, herb, wood and fish is a real item", () => {
    for (const e of [...GEMS, ...HERBS, ...WOODS, ...CATCH]) expect(ITEMS[e.item]).toBeDefined();
  });

  it("gems need luck; any gem can come out, even at low skill", () => {
    expect(cutGem(10, never).item).toBeNull();
    expect(cutGem(10, always).item).toBe(GEMS[0].item);
    expect(cutGem(10, top).item).toBe(GEMS[GEMS.length - 1].item);
    expect(new Set(GEMS.map((g) => g.weight))).toEqual(new Set([1]));
    // The great stones come only from Dragon's Eye.
    expect(GEMS.some((g) => g.item === "medium_ruby")).toBe(false);
    expect(EYE_GEMS.find((g) => g.item === "medium_ruby")?.minSkill).toBe(120);
  });

  it("far lands give better herbs and wood", () => {
    expect(herbChance(10)).toBe(50);
    expect(herbChance(300)).toBe(95);
    expect(herbUpChance(10)).toBe(2); // 20 / skill
    expect(herbUpChance(100)).toBe(0.2);
    expect(gatherHerb(100, 5, top).item).toBe("ergot");
    expect(gatherHerb(100, 200, top).item).toBe("male_fern");
    for (let i = 1; i <= 2000; i += 7) {
      const h = gatherHerb(10, 200, { int: (min: number, max: number) => Math.min(max, min + i), chance: () => true }).item;
      expect(HERBS.find((x) => x.item === h)!.minSkill).toBeLessThanOrEqual(10); // low skill can't spot rare herbs
    }
    expect(chopTree(10, 0, top).item).toBe("birch_log"); // no nuts from ordinary trees
    expect(chopTree(100, 200, top).item).toBe("ironwood_log");
    expect(chopTree(10, 280, top, true).item).toBe("hazelnut"); // the Nut Grove gives only nuts
    expect(chopTree(100, 280, top, true).item).toBe("cedar_nut");
  });

  it("herbs and trees grow on one wild tile in five, and everywhere in glades and groves", () => {
    let meadows = 0;
    let herbs = 0;
    for (let x = 20; x < 120; x++)
      for (let y = 20; y < 120; y++) {
        const t = worldTile(x, y);
        if (["Meadow", "Fields", "Heath", "Hills"].includes(t.title)) {
          meadows++;
          if (t.herbs) herbs++;
        }
      }
    expect(herbs / meadows).toBeGreaterThan(0.15);
    expect(herbs / meadows).toBeLessThan(0.25);
    for (const p of PATCHES)
      for (let dx = -p.radius; dx <= p.radius; dx++)
        for (let dy = -p.radius; dy <= p.radius; dy++) {
          const t = worldTile(p.x + dx, p.y + dy);
          if (t.safe || t.river || t.title === "Old Road") continue;
          expect(p.kind === "glade" ? t.herbs : t.trees).toBe(true);
          expect(t.nuts === true).toBe(p.kind === "nuts");
        }
    expect(Math.max(...PATCHES.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))).toBe(Math.max(Math.abs(NUT_GROVE.x), Math.abs(NUT_GROVE.y)));
  });

  it("fishing always catches something; rare fish need skill", () => {
    expect(catchFish(10, always).item).toBe("gudgeon");
    expect(catchFish(10, top).item).toBe("tiny_pearl");
    expect(catchFish(60, top).item).toBe("river_pearl");
    expect(fishWait(10)).toBe(30);
    expect(fishWait(400)).toBe(10);
  });


  it("the river runs across the whole map, with a bridge on the road", () => {
    for (const y of [-300, -100, 0, 100, 300]) expect(worldTile(riverX(y), y).river).toBe(true);
    expect(worldTile(riverX(0), 0).title).toBe("Brightwater Bridge");
    expect(worldTile(11, -9).mine).toBe("glimmerdeep");
    expect(worldTile(-24, 4).mine).toBe("pit");
  });
});

import { MINES, ORES, STAR_ORES } from "@/content/gathering";
import { PLACES } from "@/content/world";

describe("mines and ores", () => {
  it("20 ores: 10 attack and 10 defense, quality 1-10", () => {
    const metals = Object.values(ITEMS).filter((i) => "metal" in i && i.metal) as { metal: { kind: string; power: number } }[];
    expect(metals.filter((m) => m.metal.kind === "attack").map((m) => m.metal.power).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(metals.filter((m) => m.metal.kind === "defense").map((m) => m.metal.power).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const o of ORES) expect(ITEMS[o.item]).toBeDefined();
    // Every ore mine gives all 20 ores, each as likely, with no skill gate.
    expect(ORES).toHaveLength(14);
    expect(ORES.every((o) => o.weight === 1 && o.minSkill === 0)).toBe(true);
    // The six star ores come only from Starfall, with skill.
    expect(STAR_ORES).toHaveLength(20);
    expect(STAR_ORES.find((o) => o.item === "starsteel_ore")?.minSkill).toBe(160);
  });

  it("three gold, three ore and three gem mines plus the Pit, each on the map", () => {
    const kinds = Object.values(MINES).map((m) => m.kind);
    expect(kinds.filter((k) => k === "gold")).toHaveLength(3);
    expect(kinds.filter((k) => k === "ore")).toHaveLength(3);
    expect(kinds.filter((k) => k === "gem")).toHaveLength(3);
    for (const key of Object.keys(MINES)) {
      const place = PLACES.find((p) => p.mine === key)!;
      expect(place).toBeDefined();
      expect(worldTile(place.x, place.y).mine).toBe(key);
    }
  });
});
