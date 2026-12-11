import { describe, expect, it } from "vitest";
import { SPELLS } from "@/content/spells";
import { castRound, guardRound } from "@/server/game/combat";
import { duel, type Duelist } from "@/server/game/duel";

const fixed = (int: number, chance: boolean) => ({ int: (a: number, b: number) => Math.min(b, Math.max(a, int)), chance: () => chance });
const hero = { strength: 80, attack: 90, agility: 30, defense: 40, hp: 50, maxHp: 400 };

describe("vampiric strikes, Last Stand, Mirror", () => {
  it("a vampiric strike heals part of the damage", () => {
    const r = castRound(hero, SPELLS.grave_bite, 1, "ogre_brute", 5000, fixed(50, false));
    expect(r.log.some((l) => l.includes("drink"))).toBe(true);
    const plain = castRound(hero, SPELLS.death_strike, 1, "ogre_brute", 5000, fixed(50, false));
    expect(r.playerHp).toBeGreaterThan(plain.playerHp);
  });

  it("Last Stand keeps you at 1 health", () => {
    const lost = { log: ["The wolf bites.", "You fall..."], playerHp: 0, monsterHp: 30, outcome: "lost" as const };
    const g = guardRound(lost, 20, { lastStand: 2, mirror: 0 }, "wolf");
    expect(g.round.outcome).toBe("continue");
    expect(g.round.playerHp).toBe(1);
    expect(g.round.log).not.toContain("You fall...");
    expect(g.guards.lastStand).toBe(1);
    expect(guardRound(lost, 20, { lastStand: 0, mirror: 0 }, "wolf").round.outcome).toBe("lost");
  });

  it("Mirror throws part of a monster's blow back", () => {
    const r = { log: [], playerHp: 50, monsterHp: 100, outcome: "continue" as const };
    const g = guardRound(r, 100, { lastStand: 0, mirror: 3 }, "wolf");
    expect(g.round.monsterHp).toBe(90);
    expect(g.guards.mirror).toBe(2);
  });

  it("in duels the Mirror beats a pure caster more often", () => {
    const base: Duelist = { name: "A", strength: 40, attack: 40, agility: 40, defense: 40, maxHp: 600, maxMana: 400, maxStamina: 100, power: 3, spells: ["ember"] };
    const mage: Duelist = { ...base, name: "Mage", strength: 5, attack: 5, spells: ["firebolt", "ember"] };
    let rng = 1;
    const r = { int: (a: number, b: number) => a + ((rng = (rng * 16807) % 2147483647) % (b - a + 1)), chance: (p: number) => ((rng = (rng * 16807) % 2147483647) % 100) < p };
    let plain = 0;
    let mirrored = 0;
    for (let i = 0; i < 300; i++) {
      if (duel(base, mage, r).winner === 0) plain++;
      if (duel({ ...base, spells: ["ember", "mirror"] }, mage, r).winner === 0) mirrored++;
    }
    expect(mirrored).toBeGreaterThan(plain);
  });
});
