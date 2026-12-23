import { describe, expect, it } from "vitest";
import { duel, type Duelist } from "@/server/game/duel";

const rng = { int: (min: number) => min, chance: (p: number) => p >= 100 };
const hero = (name: string, over: Partial<Duelist>): Duelist => ({
  name, strength: 100, attack: 100, agility: 100, defense: 100, maxHp: 100, maxMana: 0, maxStamina: 0, power: 1, spells: [], ...over,
});

describe("reflect in duels", () => {
  // The first is quicker; each blow deals 5000 or so, and 40% of it would kill the attacker.
  const striker = hero("Striker", { strength: 10_000, attack: 10_000, agility: 200 });

  it("a killing blow is not thrown back: whoever lands it wins", () => {
    const r = duel(striker, hero("Mirrored", { reflect: 40 }), rng);
    expect(r.winner).toBe(0);
    expect(r.hpLeft).toEqual([100, 0]);
    expect(r.log.some((l) => l.includes("throws"))).toBe(false);
  });

  it("a blow the foe survives is still thrown back", () => {
    const r = duel(striker, hero("Mirrored", { reflect: 40, maxHp: 1_000_000 }), rng);
    expect(r.winner).toBe(1);
    expect(r.log.some((l) => l.includes("throws"))).toBe(true);
  });

  it("a foe held up by Last Stand still throws it back", () => {
    const r = duel(striker, hero("Stubborn", { reflect: 40, hp: 30, agility: 300, maxStamina: 100, spells: ["last_stand"] }), rng);
    expect(r.winner).toBe(1);
  });
});
