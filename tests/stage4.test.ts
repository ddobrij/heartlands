import { describe, expect, it } from "vitest";
import { CASTLES, GUARDS, guardOf, guardPrice, guardsOn } from "@/content/castles";
import { MONSTERS } from "@/content/monsters";
import { COMPANION, isCompanion } from "@/content/taming";
import { petStrike, rollEncounter } from "@/server/game/combat";
import { petLeavesAt, tameChance } from "@/server/game/taming";

describe("castle guards", () => {
  it("every castle has its own guard, stronger at higher castles", () => {
    expect(MONSTERS[guardOf("wolfcrest")].level).toBeLessThan(MONSTERS[guardOf("frostwind")].level);
    expect(guardPrice("frostwind")).toBe(CASTLES.frostwind.level * GUARDS.pricePerLevel);
  });
  it("guards serve only while paid", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    expect(guardsOn({ guards: 3, guardsUntil: new Date(now.getTime() + 1000) }, now)).toBe(3);
    expect(guardsOn({ guards: 3, guardsUntil: new Date(now.getTime() - 1000) }, now)).toBe(0);
    expect(guardsOn({ guards: 3, guardsUntil: null }, now)).toBe(0);
  });
});

describe("rare companions", () => {
  it("are harder to tame and stay a whole day", () => {
    expect(isCompanion("griffin") && isCompanion("emerald_dragon")).toBe(true);
    expect(isCompanion("ashen_dragon")).toBe(false);
    expect(tameChance(100, "griffin")).toBeLessThan(tameChance(100, "manticore"));
    const now = new Date("2026-12-12T12:00:00Z");
    expect(petLeavesAt(10, now, "unicorn").getTime() - now.getTime()).toBe(COMPANION.hours * 3_600_000);
    expect(petLeavesAt(10, now, "grey_wolf").getTime() - now.getTime()).toBeLessThanOrEqual(3_600_000);
  });
  it("appear only far away", () => {
    const always = { int: (a: number) => a, chance: () => true };
    expect(isCompanion(rollEncounter(40, 40, always) ?? "")).toBe(false);
    expect(isCompanion(rollEncounter(260, 0, always) ?? "")).toBe(true);
  });
  it("hit harder than an ordinary pet", () => {
    const sure = { int: (_a: number, b: number) => b, chance: () => false };
    const target = { ...MONSTERS.field_vole, defense: 0, agility: 0 };
    expect(petStrike("emerald_dragon", 100, target, sure).damage).toBeGreaterThan(50);
  });
});

import { SPELLS } from "@/content/spells";
import { pvpSoftCap, pvpSpell } from "@/content/place";
import { pvpStrike, type Duelist } from "@/server/game/duel";

describe("PvP: one blow at a time, no answer", () => {
  const hero = (name: string, o: Partial<Duelist> = {}): Duelist => ({
    name, strength: 60, attack: 80, agility: 20, defense: 30, maxHp: 500, maxMana: 100, maxStamina: 100, power: 2, spells: [], ...o,
  });
  const hits = { int: (_a: number, b: number) => b, chance: () => false };
  it("a blow hurts only the target; better defence means less damage", () => {
    const soft = pvpStrike(hero("A"), hero("B", { defense: 0, agility: 0 }), null, hits).damage;
    const hard = pvpStrike(hero("A"), hero("B", { defense: 200, agility: 0 }), null, hits).damage;
    expect(soft).toBeGreaterThan(hard);
    expect(soft).toBeGreaterThan(0);
  });
  it("strong heroes deal different damage each blow, and one blow is soft-capped", () => {
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rng = { int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)), chance: (p: number) => next() * 100 < p };
    const big = (name: string) => hero(name, { strength: 900, attack: 1400, agility: 250, defense: 1600, maxHp: 7500 });
    const dealt = Array.from({ length: 200 }, () => pvpStrike(big("A"), big("B"), null, rng).damage).filter((d) => d > 0);
    expect(new Set(dealt).size).toBeGreaterThan(20);
    expect(Math.max(...dealt)).toBeLessThan(7500 * 0.6);
    expect(pvpSoftCap(1000, 1000)).toBe(300 + 175);
  });
  it("a critical blow deals more", () => {
    // Rolls: miss? no; crit? yes.
    let roll = 0;
    const crit = pvpStrike(hero("A"), hero("B"), null, { int: (_a: number, b: number) => b, chance: () => roll++ === 1 });
    const plain = pvpStrike(hero("A"), hero("B"), null, hits);
    expect(crit.damage).toBeGreaterThan(plain.damage);
    expect(crit.line).toMatch(/critical/i);
  });
  it("attack spells and battle strikes work; healing does not", () => {
    const kinds = Object.values(SPELLS).map((s) => s.kind);
    expect(pvpSpell({ kind: "damage" }) && pvpSpell({ kind: "strike" }) && pvpSpell({ kind: "drain" })).toBe(true);
    expect(pvpSpell({ kind: "heal" })).toBe(false);
    expect(kinds.length).toBeGreaterThan(0);
  });
});
