import { describe, expect, it } from "vitest";
import { SMITHING } from "@/content/smithing";
import type { Rng } from "@/server/game/combat";
import {
  checkMetals,
  forge,
  forgeChance,
  gearBonus,
  gearDurability,
  gearLevel,
  gearName,
  smithSkillUpChance,
} from "@/server/game/smithing";

const yes: Rng = { int: (_a, b) => b, chance: () => true };
const no: Rng = { int: (a) => a, chance: () => false };

describe("choosing metals", () => {
  it("sums the power of attack metals for a weapon", () => {
    expect(checkMetals("weapon", { copper_ore: 3, iron_ore: 2 })).toEqual({
      ok: true,
      metals: { copper_ore: 3, iron_ore: 2 },
      count: 5,
      power: 3 * 1 + 2 * 4,
    });
  });

  it("refuses the wrong kind of metal", () => {
    expect(checkMetals("weapon", { zinc_ore: 1 }).ok).toBe(false);
    expect(checkMetals("armor", { copper_ore: 1 }).ok).toBe(false);
    expect(checkMetals("shield", { nickel_ore: 2 }).ok).toBe(true);
  });

  it("refuses non-metals, bad numbers and too many", () => {
    expect(checkMetals("weapon", { rat_pelt: 1 }).ok).toBe(false);
    expect(checkMetals("weapon", { copper_ore: 1.5 }).ok).toBe(false);
    expect(checkMetals("weapon", { copper_ore: -1 }).ok).toBe(false);
    expect(checkMetals("weapon", {}).ok).toBe(false);
    expect(checkMetals("weapon", { copper_ore: SMITHING.maxMetals + 1 }).ok).toBe(false);
    expect(checkMetals("weapon", { constructor: 1 }).ok).toBe(false);
  });
});

describe("forging", () => {
  it("chance is skill / metals, within 10–90%", () => {
    expect(forgeChance(10, 1)).toBe(10);
    expect(forgeChance(200, 4)).toBe(50);
    expect(forgeChance(101, 10)).toBe(11);
    expect(forgeChance(300, 1)).toBe(90);
  });

  it("more metals at once, faster skill growth", () => {
    // As in the old game: 100 / (skill / (metals × 5)).
    expect(smithSkillUpChance(10, 1)).toBe(50);
    expect(smithSkillUpChance(200, 2)).toBe(5);
    expect(smithSkillUpChance(200, 10)).toBe(25);
    expect(smithSkillUpChance(2000, 10)).toBe(0); // the top
  });

  it("names, levels and durability grow with power", () => {
    expect(gearName("weapon", 3)).toBe("Knife");
    expect(gearName("weapon", 12)).toBe("Sword");
    expect(gearName("shield", 40)).toBe("Tower Shield");
    expect(gearLevel(3)).toBe(1);
    expect(gearLevel(11)).toBe(2);
    expect(gearDurability(10)).toBe(130);
  });

  it("success makes the piece, failure makes nothing", () => {
    expect(forge("weapon", 10, 5, 11, yes)).toEqual({ ok: true, name: "Sword", power: 11, level: 2, durability: 140, skillUp: true });
    expect(forge("weapon", 10, 5, 11, no)).toEqual({ ok: false });
  });
});

describe("wearing gear", () => {
  it("adds attack and defense, broken or unworn gear adds nothing", () => {
    expect(
      gearBonus([
        { kind: "weapon", power: 7, equipped: true, durability: 10 },
        { kind: "armor", power: 4, equipped: true, durability: 5 },
        { kind: "shield", power: 3, equipped: true, durability: 0 },
        { kind: "weapon", power: 50, equipped: false, durability: 10 },
      ]),
    ).toMatchObject({ attack: 7, defense: 4, agility: 0, strength: 0, life: 0, mana: 0, knowledge: 0, ripper: 0 });
  });
});

describe("a blade in each hand", () => {
  const gear = [
    { kind: "weapon", power: 1000, equipped: true, durability: 9, offhand: false },
    { kind: "weapon", power: 800, equipped: true, durability: 9, offhand: true },
  ];

  it("adds half the second weapon's power to Attack, only for Pitfighters and Nightblades", () => {
    expect(gearBonus(gear, 1, { mastery: "pitfighter" }).attack).toBe(1400);
    expect(gearBonus(gear, 1, { mastery: "nightblade" }).attack).toBe(1400);
    expect(gearBonus(gear, 1, { mastery: "ironknight" }).attack).toBe(1000);
    expect(gearBonus(gear).attack).toBe(1000);
  });

  it("adds nothing to Attack once the second weapon is broken", () => {
    expect(gearBonus([gear[0], { ...gear[1], durability: 0 }], 1, { mastery: "pitfighter" }).attack).toBe(1000);
  });
});
