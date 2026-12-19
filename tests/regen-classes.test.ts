import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { hpSettle, manaPeriod } from "@/server/game/character-view";
import { regenNow } from "@/server/game/regen";
import { cityLootChance, lootChance } from "@/content/loot";
import { rollCityLoot } from "@/server/game/combat";
import { COMBAT } from "@/content/monsters";

const T0 = new Date("2026-12-20T00:00:00Z");
const at = (s: number) => new Date(T0.getTime() + s * 1000);
const hero = (heroClass: string | null, aura: string | null = null, auraUntil: Date | null = null, mastery: string | null = null) => ({
  hp: 10, maxHp: 1000, hpUpdatedAt: T0, heroClass, mastery, aura, auraUntil,
});

describe("only Wildborn heal and only Gravecallers get mana back by themselves, not their masteries", () => {
  it("health", () => {
    expect(hpSettle(hero("wildborn"), at(90)).value).toBe(20); // 9 s a point
    expect(hpSettle(hero("spellweaver"), at(3600)).value).toBe(10);
    expect(hpSettle(hero(null), at(3600)).value).toBe(10);
    expect(hpSettle(hero("wildborn", null, null, "pitfighter"), at(3600)).value).toBe(10);
    expect(hpSettle(hero("wildborn", null, null, "spiritcaller"), at(3600)).value).toBe(10);
  });
  it("mana", () => {
    expect(manaPeriod({ heroClass: "gravecaller", mastery: null })).toBe(12);
    expect(manaPeriod({ heroClass: "gravecaller", mastery: "bonelord" })).toBe(Infinity);
    expect(manaPeriod({ heroClass: "gravecaller", mastery: "soulbinder" })).toBe(Infinity);
    expect(regenNow({ value: 0, max: 100, updatedAt: T0 }, at(3600), manaPeriod({ heroClass: "spellweaver", mastery: null }))).toBe(0);
  });
  it("a Regeneration aura heals anyone while it lasts, and what it healed stays", () => {
    const h = hero("spellweaver", "regeneration", at(60));
    expect(hpSettle(h, at(30)).value).toBe(15); // 18 / 3 = 6 s a point
    expect(hpSettle(h, at(3600)).value).toBe(20);
  });
});

describe("city street animals", () => {
  it("come back in 10 minutes", () => expect(COMBAT.cityRespawnSeconds).toBe(600));
  it("drop artifacts 40% more often than wild monsters, by Ripper", () => {
    expect(cityLootChance(100)).toBe(14);
    expect(cityLootChance(25)).toBeCloseTo(lootChance(25) * 1.4);
  });
  it("drop only things of their level, never gear", () => {
    const yes = { int: (min: number) => min, chance: () => true };
    const k = rollCityLoot(2, yes, 100);
    expect(typeof k).toBe("string");
    expect(rollCityLoot(2, { ...yes, chance: () => false }, 100)).toBeNull();
  });
});
