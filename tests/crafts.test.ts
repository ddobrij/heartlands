import { describe, expect, it } from "vitest";
import { GEAR, GEAR_KINDS } from "@/content/smithing";
import { arrowsFrom, checkMetals, gearBonus, gearName, gearPower, heroSpellPower, materialPower, wearsBow } from "@/server/game/smithing";
import { MONSTERS } from "@/content/monsters";

const worn = (kind: string, power: number) => ({ kind, power, equipped: true, durability: 10 });

describe("tailoring and carpentry", () => {
  it("each kind takes its own material", () => {
    expect(checkMetals("hat", { wolf_pelt: 2, rat_pelt: 1 })).toMatchObject({ ok: true, count: 3, power: 13 });
    expect(checkMetals("hat", { copper_ore: 1 }).ok).toBe(false);
    expect(checkMetals("bow", { yew_log: 2 })).toMatchObject({ ok: true, power: 56 });
    expect(checkMetals("bow", { wolf_pelt: 1 }).ok).toBe(false);
    expect(checkMetals("weapon", { iron_ore: 1 })).toMatchObject({ ok: true, power: 4 });
    expect(materialPower("pine_log", "wood")).toBe(4);
    expect(materialPower("pine_log", "hide")).toBeNull();
  });

  it("power rules: pelts / 10, staves weaker, bows full", () => {
    // Pelts: sum of quality / 10, rounded down. 10 Champion's Hides (125) → 125; 40 → 500.
    expect(gearPower("hat", 1250)).toBe(125);
    expect(gearPower("boots", 5000)).toBe(500);
    expect(gearPower("gloves", 75)).toBe(7);
    expect(gearPower("cloak", 5)).toBe(1);
    expect(gearPower("staff", 50)).toBe(30);
    expect(gearPower("bow", 50)).toBe(50);
    expect(gearName("bow", 60)).toBe("Long Bow");
    expect(gearName("boots", 30)).toBe("Travel Boots");
  });

  it("a bow needs arrows; boots give agility", () => {
    const gear = [worn("bow", 40), worn("boots", 5), worn("hat", 8), worn("gloves", 6)];
    expect(gearBonus(gear, 10)).toMatchObject({ attack: 46, defense: 8, agility: 5 });
    expect(gearBonus(gear, 0)).toMatchObject({ attack: 6, defense: 8, agility: 5 });
    expect(wearsBow(gear)).toBe(true);
    expect(wearsBow([worn("weapon", 5)])).toBe(false);
    expect(arrowsFrom(13)).toBe(13);
  });

  it("bows and staves share the weapon slot; every kind has names", () => {
    expect(GEAR.bow.slot).toBe("weapon");
    expect(GEAR.staff.slot).toBe("weapon");
    for (const k of GEAR_KINDS) expect(GEAR[k].names[0].from).toBe(0);
  });

  it("wild beasts drop hides", () => {
    expect(MONSTERS.grey_wolf.drops?.[0].item).toBe("wolf_pelt");
    expect(MONSTERS.cave_bear.drops?.[0].item).toBe("bear_pelt");
  });
});

import { checkNuts, growChance, grownPower, improveBlock, madeLevel, recipeOf, oilStrength, temperChance, temperGain } from "@/server/game/smithing";

describe("upgrading and tempering", () => {
  it("upgrades add material power", () => {
    expect(madeLevel("hat", 120)).toBe(12);
    expect(madeLevel("weapon", 400)).toBe(40);
    // Bows and staves as at the forge: level = power / 10, up; they grow with any wood up to 5 times, no cap.
    expect(madeLevel("bow", 50)).toBe(5);
    expect(madeLevel("staff", 24)).toBe(3);
    const yew = checkMetals("bow", { yew_log: 40 });
    if (!yew.ok) throw new Error("wood");
    expect(gearPower("bow", yew.power)).toBe(1120);
    expect([1, 2, 3, 4, 5].reduce((p) => grownPower("bow", p, yew.power), 1120)).toBe(6720);
    expect(grownPower("staff", 672, yew.power)).toBe(1344);
    // Forged and sewn gear: the making chance first, then −35% each time (80 → 52 → 34 → 22 → 14).
    expect([0, 1, 2, 3, 4].map((g) => growChance(160, 2, g))).toEqual([80, 52, 34, 22, 14]);
    // …but never under the 10% floor: Tailoring 116 with 10 pelts gives 12, 8, 10 (not 5), 10, 10.
    expect([0, 1, 2, 3, 4].map((g) => growChance(116, 10, g))).toEqual([12, 10, 10, 10, 10]);
    // Any materials of the kind: they add what they would give a new piece. Boots of 10 Chimera Hides (60) are +60, level 6;
    // 10 Drake Scales (50) add +50 → 110, level 11; the same 10 Chimera Hides add +60 again.
    const chimera = checkMetals("boots", { chimera_hide: 10 });
    const drake = checkMetals("boots", { drake_scale: 10 });
    if (!chimera.ok || !drake.ok) throw new Error("pelts");
    expect(gearPower("boots", chimera.power)).toBe(60);
    expect(grownPower("boots", 60, drake.power)).toBe(110);
    expect(madeLevel("boots", 110)).toBe(11);
    expect(grownPower("boots", 60, chimera.power)).toBe(120);
    expect(grownPower("hat", 1, 6)).toBe(2);
    // Weapons take any attack ore, armour any defense ore; pelts will not do for a sword.
    expect(checkMetals("weapon", { copper_ore: 3, iron_ore: 2 })).toMatchObject({ ok: true, power: 11 });
    expect(grownPower("weapon", 400, 11)).toBe(411);
    // No cap for forged gear: 40 ore of 10 make +400, five upgrades with the same make +2400.
    expect([1, 2, 3, 4, 5].reduce((p) => grownPower("weapon", p, 400), 400)).toBe(2400);
    expect(checkMetals("weapon", { wolf_pelt: 1 })).toMatchObject({ ok: false });
    expect(recipeOf({ iron_ore: 40 })).toEqual({ iron_ore: 40 });
    expect(recipeOf({ iron_ore: 0 })).toBeNull();
    expect(recipeOf({ nonsense: 3 })).toBeNull();
    expect(recipeOf(null)).toBeNull();
  });

  it("tempering with nut oil", () => {
    expect(oilStrength(9)).toBe(3);
    expect(temperGain("weapon", 30)).toBe(30);
    expect(temperGain("hat", 30)).toBe(30);
    expect(temperGain("boots", 30)).toBe(30);
    // As in the old game: smith 100, alchemist 100, a sword of 100 and oil 10 → 10%.
    expect(temperChance(100, 100, 100, 10)).toBe(10);
    expect(temperChance(300, 300, 100, 10)).toBe(90);
    expect(temperChance(1, 1, 2000, 10)).toBe(10);
    expect(checkNuts({ hazelnut: 2, walnut: 1, cedar_nut: 1 })).toMatchObject({ ok: true, sum: 80 });
    expect(checkNuts({ copper_ore: 1 })).toMatchObject({ ok: false });
  });

  it("limits", () => {
    const base = { kind: "weapon" as const, power: 20, grade: 0, tempered: 0, listed: false };
    expect(improveBlock(base)).toBeNull();
    expect(improveBlock({ ...base, tempered: 3 })).toMatch(/At most 3/);
    expect(improveBlock({ ...base, power: 2000 })).toMatch(/stronger/);
  });
});

import { checkPoisons, coated, poisonChance, poisonDamage, poisonLevel, wornPoison } from "@/server/game/smithing";
import { attackRound } from "@/server/game/combat";

describe("poisoned weapons", () => {
  it("strength, chance, level and damage", () => {
    // One coat is a quarter of the herbs' poison: 20 Pufferfish of 100 give 500.
    expect(checkPoisons({ hemlock: 2, henbane: 1 })).toMatchObject({ ok: true, strength: 13 });
    expect(checkPoisons({ hemlock: 1 })).toMatchObject({ ok: true, strength: 1 });
    expect(checkPoisons({ pufferfish: 20 })).toMatchObject({ ok: true, strength: 500 });
    expect(checkPoisons({ pufferfish: 21 })).toMatchObject({ ok: false });
    expect(checkPoisons({ yarrow: 1 })).toMatchObject({ ok: false });
    expect(poisonChance(10, 30)).toBe(10);
    expect(poisonChance(30, 30)).toBe(20);
    expect(poisonChance(100, 10)).toBe(90);
    expect(poisonLevel(55)).toBe(5);
    // Burns for 1 up to the whole strength.
    expect(poisonDamage(30, { int: (min) => min })).toBe(1);
    expect(poisonDamage(30, { int: (_min, max) => max })).toBe(30);
    expect(poisonDamage(0, { int: (_min, max) => max })).toBe(0);
  });

  it("a second coat adds up to 1000, and the level follows the whole poison", () => {
    const first = coated({ poison: 0, level: 100 }, 500);
    expect(first).toEqual({ poison: 500, level: 150 });
    expect(coated(first, 500)).toEqual({ poison: 1000, level: 200 });
    expect(coated({ poison: 900, level: 190 }, 500)).toEqual({ poison: 1000, level: 200 });
    // Odd coats never lose a level to rounding: 15 + 15 = 30 is 3 levels.
    expect(coated(coated({ poison: 0, level: 10 }, 15), 15)).toEqual({ poison: 30, level: 13 });
  });

  it("only worn, unbroken pieces burn, and only on a landed blow", () => {
    expect(wornPoison([{ kind: "weapon", equipped: true, durability: 5, poison: 30 }, { kind: "gloves", equipped: false, durability: 5, poison: 20 }])).toBe(30);
    expect(wornPoison([{ kind: "weapon", equipped: true, durability: 0, poison: 30 }])).toBe(0);
    const hit = { int: (min: number) => min, chance: (p: number) => p >= 100 };
    const player = { strength: 10, attack: 10, agility: 10, defense: 10, hp: 100, poison: 50 };
    const r = attackRound(player, "cellar_rat", 1000, hit);
    expect(r.log.some((l) => l.includes("Poison burns") && l.endsWith(" for 1."))).toBe(true);
  });
});

describe("one-of-a-kind gear", () => {
  it("adds its extra bonuses only while worn and unbroken", () => {
    const gloves = { ...worn("gloves", 133), bonus: { life: 200, xp: 100, junk: 5, mana: "x" } };
    const b = gearBonus([gloves]);
    expect(b).toMatchObject({ attack: 133, life: 200, xp: 100, mana: 0 });
    expect(gearBonus([{ ...gloves, equipped: false }])).toMatchObject({ attack: 0, life: 0, xp: 0 });
    expect(gearBonus([{ ...gloves, durability: 0 }])).toMatchObject({ life: 0, xp: 0 });
  });
  it("Poison on worn boots adds to the hero's poison", () => {
    const boots = { ...worn("boots", 250), bonus: { xp: 100, poison: 200 } };
    expect(gearBonus([boots])).toMatchObject({ agility: 250, xp: 100, poison: 200 });
    expect(gearBonus([{ ...boots, equipped: false }])).toMatchObject({ poison: 0 });
  });
  it("Energy on a worn piece makes spells stronger, like the hero's own Energy", () => {
    const shield = { ...worn("shield", 250), bonus: { xp: 100, energy: 200 } };
    const hero = { energy: 10, heroClass: null, mastery: null };
    expect(gearBonus([shield])).toMatchObject({ defense: 250, xp: 100, energy: 200 });
    expect(heroSpellPower({ ...hero, gear: [shield] })).toBe(heroSpellPower({ ...hero, energy: 210, gear: [] }));
    expect(heroSpellPower({ ...hero, gear: [{ ...shield, equipped: false }] })).toBe(heroSpellPower({ ...hero, gear: [] }));
  });
});
