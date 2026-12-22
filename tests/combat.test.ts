import { describe, expect, it } from "vitest";
import { BUILDINGS, CITIES, PLACES } from "@/content/world";
import { CITY_MONSTERS, MONSTERS, WILD_ZONES } from "@/content/monsters";
import {
  attackRound,
  deathPenalty,
  fleeRound,
  isMonsterKey,
  rollEncounter,
  rollDrops,
  rollLoot,
  strike,
  type Rng,
} from "@/server/game/combat";
import { regenNow, regenSettle } from "@/server/game/regen";
import { cityAnimals } from "@/server/game/world";

/** Never misses, never crits, rolls the top of every range. */
const maxRolls: Rng = { int: (_min, max) => max, chance: () => false };
/** Every chance succeeds (miss, crit, flee, encounter), rolls the bottom. */
const allChances: Rng = { int: (min) => min, chance: () => true };

const hero = { hp: 50, strength: 20, attack: 22, agility: 12, defense: 14 };

describe("strike", () => {
  it("damage is attack² / (attack + defense), at least 1", () => {
    // Attack 22 vs rat defense 3 (top of 3..4 range is 4): 484 / 26 ≈ 19
    expect(strike(hero, MONSTERS.cellar_rat, maxRolls)).toEqual({ result: "hit", damage: 19 });
    const weak = { strength: 1, attack: 1, agility: 1, defense: 1 };
    const tank = { strength: 1, attack: 1, agility: 999, defense: 999 };
    expect(strike(weak, tank, maxRolls).damage).toBe(1);
  });

  it("can miss", () => {
    expect(strike(hero, MONSTERS.grey_wolf, allChances)).toEqual({ result: "miss", damage: 0 });
  });

  it("crits deal 1.5× damage", () => {
    let calls = 0;
    // First chance (miss) fails, second (crit) succeeds.
    const critOnly: Rng = { int: (_min, max) => max, chance: () => calls++ === 1 };
    expect(strike(hero, MONSTERS.cellar_rat, critOnly)).toEqual({ result: "crit", damage: 29 });
  });
});

describe("rounds", () => {
  it("killing blow ends the fight before the monster answers", () => {
    const r = attackRound(hero, "cellar_rat", 10, maxRolls);
    expect(r.outcome).toBe("won");
    expect(r.playerHp).toBe(50);
    expect(r.log).toHaveLength(2);
  });

  it("monster strikes back if it survives", () => {
    const r = attackRound(hero, "tusked_boar", 90, maxRolls);
    expect(r.outcome).toBe("continue");
    expect(r.monsterHp).toBeLessThan(90);
    expect(r.playerHp).toBeLessThan(50);
  });

  it("player can die", () => {
    const r = attackRound({ ...hero, hp: 1 }, "road_bandit", 110, maxRolls);
    expect(r.outcome).toBe("lost");
    expect(r.playerHp).toBe(0);
  });

  it("fleeing either escapes or takes a hit", () => {
    expect(fleeRound(hero, "grey_wolf", allChances).escaped).toBe(true);
    const fail = fleeRound(hero, "grey_wolf", maxRolls);
    expect(fail.escaped).toBe(false);
    expect(fail.playerHp).toBeLessThan(50);
  });
});

describe("loot, encounters, death", () => {
  it("gold stays within the monster's range", () => {
    expect(rollLoot("road_bandit", maxRolls)).toBe(12);
    expect(rollLoot("road_bandit", allChances)).toBe(5);
  });

  it("stronger monsters live further out", () => {
    expect(WILD_ZONES[0].monsters).toContain(rollEncounter(0, -5, allChances));
    expect(WILD_ZONES[2].monsters).toContain(rollEncounter(18, 3, allChances));
    expect(rollEncounter(0, -5, maxRolls)).toBeNull();
  });

  it("no monsters at the gate, mines or other cities", () => {
    expect(rollEncounter(0, 0, allChances)).toBeNull(); // the capital's tile
    for (const p of PLACES) expect(rollEncounter(p.x, p.y, allChances)).toBeNull();
    for (const c of CITIES) expect(rollEncounter(c.x, c.y, allChances)).toBeNull();
  });

  it("death burns the experience inside the level, not the level", () => {
    // Level 3 starts at 35 XP.
    expect(deathPenalty({ level: 3, xp: 50, maxHp: 60 })).toEqual({ xp: 35, xpLost: 15, hp: 15, x: 0, y: 0 });
  });

  it("a hero from the old curve, below the floor, loses nothing on death", () => {
    expect(deathPenalty({ level: 10, xp: 2000, maxHp: 60 })).toMatchObject({ xp: 2000, xpLost: 0 });
  });

  it("monster keys are validated", () => {
    expect(isMonsterKey("grey_wolf")).toBe(true);
    expect(isMonsterKey("toString")).toBe(false);
  });

  it("monsters outside give about half their health as experience, city animals none", () => {
    for (const [key, m] of Object.entries(MONSTERS)) {
      if (CITY_MONSTERS.includes(key as never) || key === "horned_champion" || key.startsWith("castle_")) expect(m.xp).toBe(0);
      else expect(Math.abs(m.xp - m.hp / 2)).toBeLessThanOrEqual(3);
    }
  });

  it("city animals drop things", () => {
    expect(rollDrops("cellar_rat", allChances)).toEqual(["rat_pelt", "rune_stone"]);
    expect(rollDrops("cellar_rat", maxRolls)).toEqual([]);
    expect(rollDrops("grey_wolf", allChances)).toEqual(["wolf_pelt"]);
    expect(rollDrops("road_bandit", allChances)).toEqual([]);
  });
});

describe("regeneration", () => {
  const t0 = new Date("2026-12-09T12:00:00Z");
  it("settling keeps the partial progress", () => {
    const r = { value: 10, max: 50, updatedAt: t0 };
    const later = new Date(t0.getTime() + 15_000);
    const s = regenSettle(r, later, 6); // 2 points back, 3 s towards the next
    expect(s.value).toBe(12);
    expect(regenNow({ value: s.value, max: 50, updatedAt: s.updatedAt }, new Date(t0.getTime() + 18_000), 6)).toBe(13);
  });
});

describe("city animals", () => {
  it("stand on streets, not in buildings or outside", () => {
    expect(cityAnimals(BUILDINGS.inn.x, BUILDINGS.inn.y)).toEqual([]);
    expect(cityAnimals(0, -10)).toEqual([]); // beyond the city map
    const street = cityAnimals(-1, 0);
    expect(street.length).toBeGreaterThanOrEqual(1);
    expect(street.length).toBeLessThanOrEqual(2);
    expect(cityAnimals(-1, 0)).toEqual(street); // same tile, same animals
  });

  it("every street has animals", () => {
    for (let x = -3; x <= 3; x++) {
      for (let y = -3; y <= 3; y++) {
        const isBuilding = Object.values(BUILDINGS).some((b) => b.x === x && b.y === y);
        expect(cityAnimals(x, y).length > 0).toBe(!isBuilding);
      }
    }
  });
});

describe("balance by distance", () => {
  it("far monsters are stronger than a straight line", async () => {
    const { MONSTERS } = await import("@/content/monsters");
    expect(MONSTERS.ashen_dragon.hp).toBeGreaterThan(18 * 50 * 1.5);
    expect(MONSTERS.ogre_brute.hp).toBe(18 * 18);
  });

  it("one blow never takes more than 60% of maximum health", () => {
    const weak = { strength: 10, attack: 10, agility: 5, defense: 5, hp: 100, maxHp: 100 };
    for (let i = 0; i < 50; i++) {
      const r = attackRound(weak, "ashen_dragon", 99999, maxRolls);
      expect(r.playerHp).toBeGreaterThanOrEqual(40);
      expect(fleeRound(weak, "ashen_dragon", maxRolls).playerHp).toBeGreaterThanOrEqual(40);
    }
  });
});

describe("bow critical hits", () => {
  it("a bow adds critical chance", () => {
    const seen: number[] = [];
    const rng = { int: (a: number) => a, chance: (p: number) => (seen.push(p), false) };
    strike({ strength: 10, attack: 10, agility: 10, defense: 10, critBonus: 10 }, { strength: 10, attack: 10, agility: 10, defense: 10 }, rng);
    strike({ strength: 10, attack: 10, agility: 10, defense: 10 }, { strength: 10, attack: 10, agility: 10, defense: 10 }, rng);
    expect(seen[1] - seen[3]).toBe(10);
  });
});

describe("a hero's hit chance (strength against agility)", () => {
  it("goes by agility's share: 40% with none, 90% at 33%, 99% from 50%", async () => {
    const { hitChance } = await import("@/server/game/combat");
    expect(hitChance(1000, 0)).toBe(40);
    expect(hitChance(67, 33)).toBeCloseTo(90);
    expect(hitChance(1000, 1000)).toBe(99);
    expect(hitChance(100, 5000)).toBe(99);
    expect(hitChance(0, 0)).toBe(40);
    expect(Math.round(hitChance(1554, 766))).toBe(90); // a Barbarian at 67/33 after class
    expect(Math.round(hitChance(2260, 728))).toBe(77); // 24% agility
    expect(Math.round(hitChance(1182, 1014))).toBe(97); // 46% agility
  });

  it("accuracy adds 0.5% per point, never above 99%", async () => {
    const { hitChance } = await import("@/server/game/combat");
    expect(hitChance(67, 33, 10)).toBeCloseTo(95);
    expect(hitChance(1755, 1012, 11)).toBeCloseTo(hitChance(1755, 1012) + 5.5);
    expect(hitChance(67, 33, 100)).toBe(99);
    expect(hitChance(1000, 0, 0)).toBe(40);
  });

  it("comes before the foe's dodge; monsters have none", async () => {
    const { missChance } = await import("@/server/game/combat");
    const foe = { strength: 100, attack: 100, agility: 100, defense: 100 };
    const me = { strength: 100, attack: 100, agility: 100, defense: 100 };
    expect(missChance(me, foe)).toBe(1); // dodge only
    expect(missChance({ ...me, hit: 50 }, foe)).toBeCloseTo(50.5); // 100 − 50 × 0.99
  });

  it("an armed hero carries it, a monster's blow does not", async () => {
    const seen: number[] = [];
    const rng = { int: (a: number) => a, chance: (p: number) => (seen.push(p), false) };
    strike({ strength: 1000, attack: 1000, agility: 0, defense: 0, hit: 40 }, { strength: 10, attack: 10, agility: 0, defense: 0 }, rng);
    expect(seen[0]).toBeGreaterThanOrEqual(60);
    seen.length = 0;
    strike({ strength: 1000, attack: 1000, agility: 0, defense: 0 }, { strength: 10, attack: 10, agility: 0, defense: 0 }, rng);
    expect(seen[0]).toBeLessThan(25);
  });
});
