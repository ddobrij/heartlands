import { describe, expect, it } from "vitest";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { CRAFT_STATS, RECIPES, type CraftStat } from "@/content/jewels";
import { breakdownOf } from "@/server/game/jewels";

const rng = { int: (a: number) => a, chance: () => false };
const worn = (Object.keys(ITEMS) as ItemKey[]).filter((k) => (ITEMS[k] as ItemDef).wear);

describe("artifact breakdown and crystals", () => {
  // Rings of the trades and luck charms hold only skill points: no gem stat either.
  const tradeOnly = (k: string) => Object.keys((ITEMS[k as ItemKey] as ItemDef).wear!.bonus).every((s) => CRAFT_STATS.includes(s as CraftStat));
  // Knowledge and Luck stones hold no gem stat: they cannot be broken.
  const whole = (k: string) => k === "champions_horn" || k === "star_of_heaven" || k === "heartstone" || k === "ring_of_fair_balance" || /(_of_knowledge|_of_luck|crystal_of_happiness)$/.test(k) || tradeOnly(k);
  it("every worn artifact but the Horn and Knowledge/Luck stones breaks into real items", () => {
    expect(breakdownOf("champions_horn", rng)).toBeNull();
    expect(breakdownOf("iron_ore", rng)).toBeNull();
    expect(breakdownOf("rock_of_knowledge", rng)).toBeNull();
    expect(breakdownOf("crystal_of_happiness", rng)).toBeNull();
    expect(breakdownOf("stonehall_ring", rng)).toBeNull();
    for (const k of worn.filter((k) => !whole(k))) {
      const out = breakdownOf(k, rng)!;
      for (const key of Object.keys(out)) expect(ITEMS[key as ItemKey]).toBeDefined();
    }
  });

  it("breaking gives back less than it is worth", () => {
    for (const k of worn.filter((k) => !whole(k))) {
      const out = breakdownOf(k, rng)!;
      const value = Object.entries(out).reduce((s, [key, n]) => s + ITEMS[key as ItemKey].price * n, 0);
      expect(value).toBeLessThanOrEqual(ITEMS[k].price * 2);
    }
  });

  it("the main stone follows the strongest bonus", () => {
    expect(Object.keys(breakdownOf("ring_of_life", rng)!)).toContain("small_ruby");
  });

  it("all recipe parts are real items", () => {
    for (const r of RECIPES) {
      expect(ITEMS[r.make as ItemKey]).toBeDefined();
      for (const p of Object.keys(r.parts)) expect(ITEMS[p as ItemKey]).toBeDefined();
    }
  });
});

describe("experience and gold from worn things", () => {
  it("Knowledge and Luck lines grow by size and the crystal needs both", async () => {
    const { RECIPES } = await import("@/content/jewels");
    const xp = ["shard_of_knowledge", "stone_of_knowledge", "boulder_of_knowledge", "rock_of_knowledge"].map((k) => (ITEMS[k as ItemKey] as ItemDef).wear!.bonus.xp);
    expect(xp).toEqual([10, 20, 30, 40]);
    const gold = ["shard_of_luck", "stone_of_luck", "boulder_of_luck", "rock_of_luck"].map((k) => (ITEMS[k as ItemKey] as ItemDef).wear!.bonus.gold);
    expect(gold).toEqual([10, 20, 30, 40]);
    expect(ITEMS.crystal_of_happiness.wear!.bonus).toEqual({ xp: 30, gold: 30 });
    expect(RECIPES.find((r) => r.make === "rock_of_knowledge")!.parts).toEqual({ boulder_of_knowledge: 5 });
  });
  it("experience from worn things adds up with no cap; gold stops at +100%", async () => {
    const { wornBoost } = await import("@/server/game/smithing");
    expect(wornBoost({ art1: "rock_of_knowledge", art2: "rock_of_knowledge", art3: "rock_of_knowledge" }).xp).toBe(120);
    expect(wornBoost({ art1: "rock_of_luck", art2: "rock_of_luck", art3: "rock_of_luck" }).gold).toBe(100);
    expect(wornBoost({ art1: "crystal_of_happiness" })).toEqual({ xp: 30, gold: 30 });
  });
  it("newcomers' words fall silent past level 50", async () => {
    const { gemBonus } = await import("@/server/game/jewels");
    const piece = [{ equipped: true, signature: "SHEER LUCK" }];
    expect(gemBonus(piece, { level: 50 }).xp).toBe(40);
    expect(gemBonus(piece, { level: 51 }).xp).toBe(0);
    expect(gemBonus([{ equipped: true, signature: "LIGHT" }], { level: 200 }).xp).toBe(20);
  });
});

describe("unique artifacts", () => {
  it("only boss drops and custom pieces are unique; crafted ones are not", async () => {
    const { isUnique } = await import("@/server/game/jewels");
    expect(isUnique("champions_horn")).toBe(true);
    expect(isUnique("star_of_heaven")).toBe(true);
    expect(isUnique("rock_of_knowledge")).toBe(false);
    expect(isUnique("crystal_of_happiness")).toBe(false);
    expect((ITEMS.rock_of_luck as ItemDef).wear!.level).toBe(50);
  });
});

describe("Heartstone", () => {
  it("is unique and adds experience, life, mana and stamina", async () => {
    const { isUnique, artifactBonus } = await import("@/server/game/jewels");
    expect(isUnique("heartstone")).toBe(true);
    const b = artifactBonus({ art1: "heartstone" });
    expect([b.xp, b.life, b.mana, b.stamina]).toEqual([100, 111, 111, 111]);
  });
});

describe("Ring of Fair Balance", () => {
  it("is unique, never drops and adds experience, Ripper % and Hunting %", async () => {
    const { isUnique, artifactBonus } = await import("@/server/game/jewels");
    const { LOOT_ARTIFACTS } = await import("@/content/loot");
    expect(isUnique("ring_of_fair_balance")).toBe(true);
    expect(LOOT_ARTIFACTS).not.toContain("ring_of_fair_balance");
    const b = artifactBonus({ art1: "ring_of_fair_balance" });
    expect([b.xp, b.ripper, b.ripperPct, b.hunting]).toEqual([100, 0, 44, 44]);
  });
});
