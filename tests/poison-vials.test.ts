import { describe, expect, it } from "vitest";
import { MONSTERS } from "@/content/monsters";
import { TRIAL } from "@/content/classes";
import { brewResult, elixirName, vialChance } from "@/server/game/alchemy";
import { strike, type Rng } from "@/server/game/combat";

const sure: Rng = { int: (min, max) => max, chance: () => false } as Rng;

describe("poison vials and the trial", () => {
  it("only poisonous herbs add up to a vial's strength", () => {
    const r = brewResult({ black_lotus: 3, death_cap: 1 });
    expect(r.poison).toBe(290);
    expect(Object.values(r.stats).every((v) => v === 0)).toBe(true);
    expect(elixirName({ ...r.stats, poison: 290 })).toBe("Poison Vial [−290]");
  });

  it("stronger vials are harder to brew", () => {
    expect(vialChance(100, 100)).toBe(20);
    expect(vialChance(1000, 1000)).toBe(20);
    expect(vialChance(1, 1000)).toBe(10);
    expect(vialChance(1000, 50)).toBe(90);
  });

  it("the Warden is level 50 and its hide stops most of a blow", () => {
    const w = MONSTERS[TRIAL.monster];
    expect(w.level).toBe(50);
    expect(TRIAL.hpMin).toBe(1111);
    expect(TRIAL.hpMax).toBe(1601);
    const hero = { strength: 600, attack: 600, agility: 600, defense: 600, luck: 0, level: 100 };
    const bare = strike(hero as never, { ...w, hide: undefined } as never, sure).damage;
    const hidden = strike(hero as never, w as never, sure).damage;
    expect(hidden).toBeLessThanOrEqual(Math.ceil(bare * 0.06));
  });
});
