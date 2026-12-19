import { describe, expect, it } from "vitest";
import { MONSTERS } from "@/content/monsters";
import { TRIAL } from "@/content/classes";
import { brewResult, elixirName, vialChance } from "@/server/game/alchemy";
import { attackRound, castRound, monsterBlow, strike, trialBlow, type Rng } from "@/server/game/combat";
import { SPELLS } from "@/content/spells";
import { canTame } from "@/server/game/taming";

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
    expect(TRIAL.hpMin).toBe(1200);
    expect(TRIAL.hpMax).toBe(2100);
    const hero = { strength: 600, attack: 600, agility: 600, defense: 600, luck: 0, level: 100 };
    const bare = strike(hero as never, { ...w, hide: undefined } as never, sure).damage;
    const hidden = strike(hero as never, w as never, sure).damage;
    expect(hidden).toBeLessThanOrEqual(Math.ceil(bare * 0.06));
  });

  it("the trial foe's first blow takes most of your health, the next one kills", () => {
    const first = trialBlow("Warden", 1000, 1000, 0, sure);
    expect(first.lost).toBe(false);
    expect(first.playerHp).toBe(250); // 75% taken at the top roll
    const low: Rng = { int: (min) => min, chance: () => false };
    expect(trialBlow("Warden", 1000, 1000, 0, low).playerHp).toBe(400);
    // Healed back to full, the second blow still kills.
    expect(trialBlow("Warden", 1000, 1000, 1, low)).toMatchObject({ playerHp: 0, lost: true });
    // A critical blow as you step in kills at once.
    expect(trialBlow("Warden", 1000, 1000, 0, low, true)).toMatchObject({ playerHp: 0, lost: true });
  });

  it("in a fight the trial foe counts blows and ignores sleep, block and reflect", () => {
    const hero = { strength: 10, attack: 10, agility: 10, defense: 10, hp: 900, maxHp: 900, block: 50, reflect: 50 };
    const r1 = attackRound({ ...hero, trialBlows: 0 }, TRIAL.monster, 2000, sure);
    expect(r1).toMatchObject({ outcome: "continue", struck: true, playerHp: 225 });
    const r2 = attackRound({ ...hero, trialBlows: 1, block: 100 }, TRIAL.monster, 2000, sure);
    expect(r2.outcome).toBe("lost");
    expect(monsterBlow({ ...hero, trialBlows: 1, asleep: true }, TRIAL.monster, sure).lost).toBe(true);
    const always: Rng = { int: (min, max) => max, chance: () => true };
    const slept = castRound({ ...hero, trialBlows: 0 }, SPELLS.slumber, 1, TRIAL.monster, 2000, always);
    expect(slept.slept).toBeFalsy();
    expect(canTame(TRIAL.monster)).toBe(false);
  });
});
