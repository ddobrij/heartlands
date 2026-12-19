import { describe, expect, it } from "vitest";
import { ARENA, bossRespawnAt, elo, winnings } from "@/content/arena";
import { WILD_ZONES } from "@/content/monsters";
import { duel, type Duelist } from "@/server/game/duel";
import { worldTile } from "@/server/game/world";
import { ARTIFACTS } from "@/server/game/jewels";

const rng = { int: (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1)), chance: (p: number) => Math.random() * 100 < p };
const base = { maxMana: 100, maxStamina: 60, power: 1, spells: [] };
const strong: Duelist = { ...base, name: "Strong", strength: 300, attack: 400, agility: 200, defense: 300, maxHp: 800 };
const weak: Duelist = { ...base, name: "Weak", strength: 30, attack: 40, agility: 20, defense: 30, maxHp: 100 };

describe("arena", () => {
  it("the stronger hero wins almost always", () => {
    let wins = 0;
    for (let i = 0; i < 200; i++) if (duel(strong, weak, rng).winner === 0) wins++;
    expect(wins).toBeGreaterThan(190);
  });

  it("a duel always ends", () => {
    const r = duel(strong, { ...strong, name: "Twin" }, rng);
    expect(r.rounds).toBeLessThanOrEqual(30);
    expect(r.log.length).toBeGreaterThan(1);
  });

  it("a mage uses spells", () => {
    const mage: Duelist = { ...weak, name: "Mage", maxHp: 5000, maxMana: 200, power: 10, spells: ["spark", "ember", "firebolt"] };
    const r = duel(mage, strong, rng);
    expect(r.log.some((l) => l.includes("casts Firebolt"))).toBe(true);
  });

  it("rating and winnings", () => {
    expect(elo(1000, 1000)).toEqual({ winner: 1016, loser: 984, delta: 16 });
    expect(elo(1400, 1000).delta).toBeLessThan(16);
    expect(winnings(100)).toBe(190);
    expect(winnings(0)).toBe(0);
  });

  it("the arena is a safe tile and the boss is not a wild monster", () => {
    expect(worldTile(ARENA.x, ARENA.y).title).toBe(ARENA.name);
    expect(worldTile(ARENA.x, ARENA.y).safe).toBe(true);
    expect(WILD_ZONES.some((z) => (z.monsters as string[]).includes("horned_champion"))).toBe(false);
    expect(ARTIFACTS).not.toContain("champions_horn");
  });
});

describe("bossRespawnAt", () => {
  it("is a moment of the next UTC day", () => {
    const now = new Date("2026-12-20T23:59:00Z");
    expect(bossRespawnAt(now, 0).toISOString()).toBe("2026-12-21T00:00:00.000Z");
    expect(bossRespawnAt(now, 24 * 60 - 1).toISOString()).toBe("2026-12-21T23:59:00.000Z");
    expect(bossRespawnAt(new Date("2026-12-31T00:01:00Z"), 90).toISOString()).toBe("2027-01-01T01:30:00.000Z");
  });
});
