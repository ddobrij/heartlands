import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { ARTIFACTS, artifactBonus, canSet, setStats, combineChance, gemBonus, gemKey, gemStats, meltArtifacts, nextGem, setChance } from "@/server/game/jewels";
import { gearBonus } from "@/server/game/smithing";

describe("gems and artifacts", () => {
  it("every stone has four sizes that are real items", () => {
    for (const stone of ["ruby", "pearl", "emerald", "topaz", "obsidian", "diamond"] as const) {
      for (let size = 0; size < 4; size++) expect(ITEMS[gemKey(stone, size)]).toBeDefined();
    }
    expect(nextGem("tiny_ruby")).toBe("small_ruby");
    expect(nextGem("medium_pearl")).toBe("river_pearl");
    expect(nextGem("great_ruby")).toBeNull();
    expect(nextGem("copper_ore")).toBeNull();
  });

  it("gem stats and chances", () => {
    expect(gemStats("small_obsidian")).toEqual({ stat: "attack", bonus: 40, level: 18 });
    expect(gemStats("great_opal")).toEqual({ stat: "block", bonus: 12, level: 50 });
    expect(gemStats("tiny_jasper")).toEqual({ stat: "ripper", bonus: 3, level: 8 });
    expect(combineChance(10)).toBe(10); // the skill, at most 90%
    expect(combineChance(100)).toBe(90);
    expect(setChance(10, 8)).toBe(4); // skill / √level, rounded up
    expect(setChance(100, 8)).toBe(36);
    expect(setChance(1000, 8)).toBe(90);
  });

  it("at most two different stones per piece", () => {
    expect(canSet([], "tiny_ruby")).toBeNull();
    expect(canSet(["tiny_ruby"], "small_topaz")).toMatch(/already enhanced/);
    expect(canSet([], "small_topaz", "OAK")).toMatch(/already enhanced/);
    expect(canSet([], "copper_ore")).toMatch(/cannot be set/);
    expect(canSet([], "heart_of_an_angel")).toBeNull();
    expect(canSet([], "troll_hide")).toBeNull();
    expect(canSet(["troll_hide"], "tiny_ruby")).toMatch(/already enhanced/);
  });

  it("creature parts give their first stat, hides Defense = quality", () => {
    expect(setStats("heart_of_an_angel")).toEqual({ stat: "life", bonus: 75, level: 40 });
    expect(setStats("soul_of_a_demon")).toEqual({ stat: "strength", bonus: 150, level: 50 });
    expect(setStats("troll_hide")).toEqual({ stat: "defense", bonus: 25, level: 25 });
    expect(setStats("champion_hide")).toEqual({ stat: "defense", bonus: 120, level: 50 });
    expect(setStats("ring_of_life")).toBeNull();
    expect(gemBonus([{ equipped: true, gems: ["heart_of_an_angel"] }, { equipped: true, gems: ["wolf_pelt"] }])).toMatchObject({ life: 75, strength: 0, defense: 6 });
  });

  it("gems in worn gear and worn artifacts add to stats", () => {
    const gear = [
      { kind: "weapon", power: 10, equipped: true, durability: 0, gems: ["tiny_ruby", "small_obsidian"] },
      { kind: "armor", power: 5, equipped: false, durability: 9, gems: ["great_diamond"] },
    ];
    expect(gemBonus(gear)).toMatchObject({ life: 20, attack: 40, defense: 0 });
    expect(artifactBonus({ art1: "guards_ring", art3: "bone_amulet" })).toMatchObject({ attack: 25, defense: 25, mana: 15 });
    // A broken sword gives no attack itself, but its gems still work.
    expect(gearBonus(gear, 1, { art1: "silver_ring" })).toMatchObject({ attack: 40, life: 40 });
  });

  it("melting gives an artifact no higher than Jewelcraft / 2", () => {
    const top = { int: (_: number, max: number) => max, chance: () => true };
    const level = (k: string) => (ITEMS[k as keyof typeof ITEMS] as { wear?: { level: number } }).wear!.level;
    expect(level(meltArtifacts(10, top))).toBeLessThanOrEqual(5);
    expect(level(meltArtifacts(80, top))).toBeLessThanOrEqual(40);
    expect(ARTIFACTS.length).toBeGreaterThanOrEqual(10);
  });
});

import { SIGNATURES, LETTERS, RUNES } from "@/content/runes";
import { boosted, canSign, carveChance, runesFor, setSkillUpChance, signChance, signLevel, signSkillUpChance, signatureBonus } from "@/server/game/runes";

describe("runes and signatures", () => {
  it("every rune is an item and every word uses known runes", () => {
    for (const l of LETTERS) expect(RUNES[l]).toBeDefined();
    for (const s of SIGNATURES) for (const k of Object.keys(runesFor(s.word))) expect(ITEMS[k as keyof typeof ITEMS]).toBeDefined();
  });

  it("chances, levels and bonuses", () => {
    expect(carveChance(10, "A")).toBe(10); // the skill, at most 90%
    expect(carveChance(10, "Q")).toBe(10);
    expect(carveChance(200, "Q")).toBe(90);
    expect(signChance(10, "OAK")).toBe(4); // skill / runes, rounded up
    expect(signChance(100, "DRAGON HEART")).toBe(9);
    expect(signSkillUpChance(200, "OAK")).toBe(1.5);
    expect(signSkillUpChance(10, "DRAGON HEART")).toBe(100);
    expect(setSkillUpChance(100, 8)).toBe(8);
    expect(runesFor("OAK")).toEqual({ rune_o: 1, rune_a: 1, rune_k: 1 });
    expect(runesFor("OLD KING")).toMatchObject({ rune_space: 1, rune_o: 1, rune_k: 1 });
    expect(signLevel("OAK")).toBe(6);
    expect(signatureBonus("OAK")).toMatchObject({ defense: 12, strength: 1, attack: 6 });
    expect(boosted(100, SIGNATURES.find((s) => s.word === "FANG")!)).toBe(115);
  });

  it("only clean pieces of the right kind", () => {
    const oak = SIGNATURES.find((s) => s.word === "OAK")!;
    expect(canSign({ kind: "shield", gems: [], signature: null }, oak)).toBeNull();
    expect(canSign({ kind: "weapon", gems: [], signature: null }, oak)).toMatch(/does not fit/);
    expect(canSign({ kind: "shield", gems: ["tiny_ruby"], signature: null }, oak)).toMatch(/already enhanced/);
    expect(canSign({ kind: "shield", gems: [], signature: "OAK" }, oak)).toMatch(/already enhanced/);
  });
});

import { RECIPES, recipeId } from "@/content/jewels";

describe("rare recipes", () => {
  it("every recipe uses real items and makes a wearable artifact", () => {
    for (const r of RECIPES) {
      const made = ITEMS[r.make as keyof typeof ITEMS] as { wear?: { level: number } };
      expect(made?.wear).toBeDefined();
      for (const k of Object.keys(r.parts)) expect(ITEMS[k as keyof typeof ITEMS]).toBeDefined();
    }
  });

  it("no recipe has a Jewelcraft minimum (the chance is the skill)", () => {
    for (const r of RECIPES) expect(r).not.toHaveProperty("skill");
  });

  it("every recipe has its own id, so a second recipe for a thing can be picked", () => {
    const ids = RECIPES.map(recipeId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(RECIPES.filter((r) => r.make === "soul_of_an_angel").map(recipeId)).toEqual(["soul_of_an_angel", "angel_from_seraphs"]);
  });
});

describe("melting", () => {
  it("never gives a rare-recipe artifact", () => {
    for (const r of RECIPES) expect(ARTIFACTS).not.toContain(r.make);
  });
});

import { isUnique, wearRefusal, wornStats } from "@/server/game/jewels";

describe("three shared artifact slots", () => {
  it("gems can be worn too", () => {
    expect(wornStats("medium_diamond")?.gem).toBe(true);
    expect(wornStats("silver_ring")?.gem).toBe(false);
    expect(wornStats("oak_log")).toBeNull();
  });
  it("two alike are fine, a unique artifact only once", () => {
    expect(wearRefusal({ art1: "silver_ring" }, "art2", "silver_ring", 50)).toBeNull();
    // Crafted crystals are not unique: two alike are fine. Boss drops and custom pieces are.
    expect(isUnique("crystal_of_creation")).toBe(false);
    expect(wearRefusal({ art1: "crystal_of_creation" }, "art2", "crystal_of_creation", 50)).toBeNull();
    expect(isUnique("star_of_heaven")).toBe(true);
    expect(wearRefusal({ art1: "star_of_heaven" }, "art2", "star_of_heaven", 60)).toMatch(/unique/);
    expect(wearRefusal({ art1: "star_of_heaven" }, "art1", "star_of_heaven", 60)).toBeNull();
    expect(wearRefusal({}, "art1", "silver_ring", 1)).toMatch(/from level/);
  });
});
