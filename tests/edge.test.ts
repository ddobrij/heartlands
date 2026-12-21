import { describe, expect, it } from "vitest";
import { EDGE, MONSTERS, STRONG, WILD_ZONES, type MonsterKey } from "@/content/monsters";
import { rollEncounter } from "@/server/game/combat";
import { COMPANION } from "@/content/taming";

const edge = WILD_ZONES[WILD_ZONES.length - 1];

describe("fiends of the map's edge", () => {
  it("live only from EDGE.from to 300 steps, five of every level 40–50, with the five ordinary level-50 monsters", () => {
    expect(edge.upTo).toBe(300);
    expect(WILD_ZONES[WILD_ZONES.length - 2].upTo).toBe(EDGE.from);
    expect(edge.monsters).toHaveLength(60);
    for (let level = 40; level <= 49; level++) {
      expect(edge.monsters.filter((k) => MONSTERS[k].level === level), `level ${level}`).toHaveLength(5);
    }
    expect(edge.monsters.filter((k) => MONSTERS[k].level === 50)).toHaveLength(10);
    expect(edge.monsters).toContain("elder_dragon");
  });

  it("levels 45–49 live only from 261 steps on", () => {
    for (const z of WILD_ZONES.filter((z) => z.upTo <= 260)) {
      for (const k of z.monsters) expect(MONSTERS[k].level, k).toBeLessThan(45);
    }
    expect(WILD_ZONES.find((z) => z.upTo === 260)).toBeDefined();
  });

  it("no level-50 monster jumps at heroes before EDGE.from steps", () => {
    for (const z of WILD_ZONES.slice(0, -1)) {
      for (const k of z.monsters) expect(MONSTERS[k].level, k).toBeLessThan(50);
    }
    const nearer = new Set(WILD_ZONES.slice(0, -1).flatMap((z) => z.monsters));
    for (const k of edge.monsters) expect(nearer.has(k), k).toBe(false);
  });

  it("are EDGE.might times stronger than an ordinary monster of their level and build", () => {
    // Lucifer is balanced, level 50, like the Lord of the Graves.
    const plain = MONSTERS.lord_of_the_graves;
    const fiend = MONSTERS.lucifer;
    expect(fiend.level).toBe(plain.level);
    for (const s of ["hp", "attack", "defense", "strength", "agility"] as const) {
      expect(Math.abs(fiend[s] - plain[s] * EDGE.might), s).toBeLessThanOrEqual(1);
    }
    expect(fiend.xp).toBe(Math.round(fiend.hp / 2));
    expect(fiend.gold).toEqual([Math.round(plain.gold[0] * EDGE.might), Math.round(plain.gold[1] * EDGE.might)]);
  });

  it("jump at heroes only at the edge", () => {
    const ordinary = ["ashen_dragon", "hollow_king", "elder_dragon", "lord_of_the_graves", "world_serpent"];
    const fiends = new Set<MonsterKey>(edge.monsters.filter((k) => !ordinary.includes(k)));
    // At 279 steps an ordinary far monster, at 280 a fiend (the companion roll is forced off).
    const noCompanion = { int: (a: number) => a, chance: (p: number) => p !== COMPANION.appearChance };
    expect(fiends.has(rollEncounter(279, 0, noCompanion, false, 500)!)).toBe(false);
    expect(fiends.has(rollEncounter(0, -290, noCompanion, false, 500)!)).toBe(true);
  });
});

describe("strong monsters of levels 10–39", () => {
  it("five of every level, EDGE.might times stronger, each in the belt of its level among ordinary monsters", () => {
    expect(STRONG).toHaveLength(150);
    for (let level = 10; level <= 39; level++) {
      expect(STRONG.filter((k) => MONSTERS[k].level === level), `level ${level}`).toHaveLength(5);
    }
    for (const k of STRONG) {
      const zones = WILD_ZONES.filter((z) => z.monsters.includes(k));
      expect(zones, k).toHaveLength(1);
      const ordinary = zones[0].monsters.filter((m) => !STRONG.includes(m) && MONSTERS[m].level === MONSTERS[k].level);
      expect(ordinary.length, k).toBeGreaterThanOrEqual(4);
    }
    // A level-30 balanced one against the ordinary balanced level-30 build.
    const plainHp = Math.round(18 * 30 * 1.3);
    expect(Math.abs(MONSTERS.bandit_king.hp - plainHp * EDGE.might)).toBeLessThanOrEqual(1);
  });
});
