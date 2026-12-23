import { describe, expect, it } from "vitest";
import { CLASSES, MASTERIES, type ClassKey, type MasteryKey } from "@/content/classes";
import { SPELLS, knownSpells, spellPower, type SpellDef } from "@/content/spells";
import { castRound } from "@/server/game/combat";

const fixed = (int: number, chance: boolean) => ({ int: (a: number, b: number) => Math.min(b, Math.max(a, int)), chance: () => chance });
const hero = { strength: 50, attack: 60, agility: 30, defense: 40, hp: 100, maxHp: 200 };

describe("spells", () => {
  it("every class and mastery has its own spells", () => {
    for (const k of Object.keys(CLASSES) as ClassKey[]) expect(Object.values(SPELLS).filter((s: SpellDef) => s.for === k && s.kind !== "aura" && s.kind !== "form").length).toBe(3);
    for (const k of Object.keys(MASTERIES) as MasteryKey[]) expect(Object.values(SPELLS).filter((s: SpellDef) => s.for === k).length).toBeGreaterThanOrEqual(2);
  });

  it("you know spells of your path and level only", () => {
    expect(knownSpells({ level: 1, heroClass: null, mastery: null })).toEqual(["spark", "mend"]);
    const mage = knownSpells({ level: 30, heroClass: "spellweaver", mastery: null });
    expect(mage).toContain("firebolt");
    expect(mage).toContain("slumber");
    expect(mage).not.toContain("frost_lance");
    expect(mage).not.toContain("cleave");
    expect(knownSpells({ level: 52, heroClass: "spellweaver", mastery: "starseer" })).toContain("radiance");
  });

  it("spell power grows with energy and class magic", () => {
    expect(spellPower(0, 0)).toBe(1);
    expect(spellPower(20, 0)).toBe(2);
    expect(spellPower(20, 20)).toBeCloseTo(2.4);
  });

  it("damage, heal, drain and stun", () => {
    const dmg = castRound(hero, SPELLS.firebolt, 2, "ogre_brute", 9999, fixed(100, false));
    expect(dmg.monsterHp).toBe(9999 - 60);
    const heal = castRound(hero, SPELLS.mend, 2, "ogre_brute", 9999, fixed(100, true));
    expect(heal.log[0]).toContain("heal 24");
    const drain = castRound(hero, SPELLS.leech, 2, "ogre_brute", 9999, fixed(100, true));
    expect(drain.log[0]).toContain("gives you 8 health");
    const stun = castRound(hero, SPELLS.slumber, 2, "ogre_brute", 9999, fixed(100, true));
    expect(stun.playerHp).toBe(100);
    expect(stun.log).toHaveLength(1);
    expect(stun.slept).toBe(true);
    const kill = castRound(hero, SPELLS.firebolt, 2, "ogre_brute", 10, fixed(100, false));
    expect(kill.outcome).toBe("won");
  });

  it("a strike hits harder than a plain blow", () => {
    const r = castRound(hero, SPELLS.cleave, 1, "ogre_brute", 9999, fixed(1000, false));
    expect(r.log[0]).toBe("Cleave!");
    expect(9999 - r.monsterHp).toBeGreaterThan(0);
  });
  it("a sleeping monster does not strike until it wakes", async () => {
    const { attackRound, fleeRound, monsterBlow } = await import("@/server/game/combat");
    expect(SPELLS.slumber.wake).toBe(67);
    const r = attackRound({ ...hero, asleep: true }, "ogre_brute", 9999, fixed(100, true));
    expect(r.playerHp).toBe(hero.hp);
    expect(r.log.at(-1)).toContain("sleeps");
    expect(fleeRound({ ...hero, asleep: true }, "ogre_brute", fixed(100, false)).escaped).toBe(true);
    expect(monsterBlow({ ...hero, asleep: true }, "ogre_brute", fixed(100, true)).playerHp).toBe(hero.hp);
  });
});
