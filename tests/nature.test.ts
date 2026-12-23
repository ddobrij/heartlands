import { describe, expect, it } from "vitest";
import { CATCH, GEMS, HERBS, NATURE, NUT_GROVE, PATCHES, WOODS, patchAt, patchCells, riverX } from "@/content/nature";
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
    // Gem mines give only tiny stones and shards: bigger ones are made at the jeweller.
    expect(GEMS.some((g) => g.item.startsWith("small_") || g.item.startsWith("medium_"))).toBe(false);
  });

  it("far lands give better herbs and wood", () => {
    expect(herbChance(10)).toBe(100); // picking always works
    expect(herbChance(300)).toBe(100);
    expect(herbUpChance(10)).toBe(1); // 10 / skill
    expect(herbUpChance(100)).toBe(0.1);
    expect(herbUpChance(2000)).toBe(0);
    expect(gatherHerb(100, 5, top).item).toBe("ergot");
    expect(gatherHerb(100, 200, top).item).toBe("male_fern");
    // Which herb comes depends only on the distance: skill 1 and skill 2000 get the same herbs.
    for (let i = 1; i <= 2000; i += 7) {
      const rng = () => ({
        int: (min: number, max: number) => Math.min(max, min + i),
        chance: () => true,
      });
      expect(gatherHerb(1, 200, rng()).item).toBe(gatherHerb(2000, 200, rng()).item);
      const near = gatherHerb(2000, 5, rng()).item;
      expect(HERBS.find((x) => x.item === near)!.minDistance).toBeLessThanOrEqual(5);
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
      for (const [x, y] of patchCells(p)) {
        const t = worldTile(x, y);
        if (t.safe || t.river || t.title === "Old Road") continue;
        expect(p.kind === "glade" ? t.herbs : t.trees).toBe(true);
        expect(t.nuts === true).toBe(p.kind === "nuts");
      }
    expect(Math.max(...PATCHES.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))).toBe(Math.max(Math.abs(NUT_GROVE.x), Math.abs(NUT_GROVE.y)));
  });

  it("herb glades are round patches of 17 to 19 herb tiles, and now and then give any herb", () => {
    for (const p of PATCHES.filter((g) => g.kind === "glade")) {
      const herbs = patchCells(p).filter(([x, y]) => worldTile(x, y).herbs && patchAt(x, y) === p).length;
      expect(herbs).toBeGreaterThanOrEqual(17);
      expect(herbs).toBeLessThanOrEqual(19);
    }
    // Near the capital a far herb comes only in a glade, on the lucky roll; skill 1 is enough.
    const distanceOf = (item: string | null) => HERBS.find((h) => h.item === item)!.minDistance;
    const lucky = {
      int: (_min: number, max: number) => max,
      chance: () => true,
    };
    const unlucky = {
      int: (_min: number, max: number) => max,
      chance: (pct: number) => pct !== NATURE.gladeAnyHerbPct,
    };
    expect(distanceOf(gatherHerb(1, 5, lucky).item)).toBeLessThanOrEqual(5);
    expect(distanceOf(gatherHerb(1, 5, unlucky, 1, true).item)).toBeLessThanOrEqual(5);
    expect(distanceOf(gatherHerb(1, 5, lucky, 1, true).item)).toBeGreaterThan(5);
    for (let i = 0; i < 3000; i += 3) {
      const rng = {
        int: (min: number, max: number) => Math.min(max, min + i),
        chance: () => true,
      };
      expect(gatherHerb(1, 5, rng, 1, true).item).not.toBeNull();
    }
    const every = new Set<string | null>();
    for (let i = 0; i < 3000; i++)
      every.add(
        gatherHerb(
          1,
          5,
          {
            int: (min: number, max: number) => Math.min(max, min + i),
            chance: () => true,
          },
          1,
          true,
        ).item,
      );
    expect(every.size).toBe(HERBS.length); // any herb of the land, even the rarest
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

import { MINES, ORES } from "@/content/gathering";
import { PLACES } from "@/content/world";

describe("mines and ores", () => {
  it("20 ores: 10 attack and 10 defense, quality 1-10", () => {
    const metals = Object.values(ITEMS).filter((i) => "metal" in i && i.metal) as { metal: { kind: string; power: number } }[];
    expect(
      metals
        .filter((m) => m.metal.kind === "attack")
        .map((m) => m.metal.power)
        .sort((a, b) => a - b),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(
      metals
        .filter((m) => m.metal.kind === "defense")
        .map((m) => m.metal.power)
        .sort((a, b) => a - b),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const o of ORES) expect(ITEMS[o.item]).toBeDefined();
    // Every ore mine gives all 20 ores, each as likely, with no skill gate.
    expect(ORES).toHaveLength(20);
    expect(ORES.every((o) => o.weight === 1 && o.minSkill === 0)).toBe(true);
    // Every mine of a kind is the same.
    for (const kind of ["ore", "gem"] as const)
      expect(
        new Set(
          Object.values(MINES)
            .filter((m) => m.kind === kind)
            .map((m) => m.stock),
        ).size,
      ).toBe(1);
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

describe("the small map", () => {
  it("knows every tree for chopping within its edges, a whole grove at once", async () => {
    const { treesAround } = await import("@/server/game/world");
    const { worldTile } = await import("@/server/game/world");
    const { PATCHES } = await import("@/content/nature");
    const g = PATCHES.find((p) => p.kind === "grove")!;
    const seen = treesAround(g.x, g.y);
    expect(seen.length).toBeGreaterThanOrEqual(8);
    for (const t of seen) {
      expect(worldTile(t.x, t.y).trees).toBe(true);
      expect(Math.max(Math.abs(t.x - g.x), Math.abs(t.y - g.y))).toBeLessThanOrEqual(4);
    }
  });
});
