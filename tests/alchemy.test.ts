import { describe, expect, it } from "vitest";
import { ALCHEMY } from "@/content/alchemy";
import { brewChance, brewResult, brewSkillUpChance, checkIngredients, drinkEffect, elixirName, elixirPrice, isIngredient } from "@/server/game/alchemy";
import { monsterBlow } from "@/server/game/combat";

describe("alchemy", () => {
  it("herbs and fish are ingredients, ore is not", () => {
    expect(isIngredient("yarrow")).toBe(true);
    expect(isIngredient("carp")).toBe(true);
    expect(isIngredient("copper_ore")).toBe(false);
    expect(isIngredient("toString")).toBe(false);
  });

  it("checks what the player chose", () => {
    expect(checkIngredients({ yarrow: 2, thyme: 1 })).toEqual({ ok: true, items: { yarrow: 2, thyme: 1 }, count: 3 });
    expect(checkIngredients({ copper_ore: 1 }).ok).toBe(false);
    expect(checkIngredients({ yarrow: -1 }).ok).toBe(false);
    expect(checkIngredients({ yarrow: 1.5 }).ok).toBe(false);
    expect(checkIngredients({}).ok).toBe(false);
    expect(checkIngredients({ yarrow: ALCHEMY.maxIngredients + 1 }).ok).toBe(false);
  });

  it("elixir = herb power × 2, poison is counted apart", () => {
    const r = brewResult({ yarrow: 2, sweet_flag: 1, wild_mint: 1 });
    expect(r.stats).toEqual({ life: 308, mana: 200, attack: 0, defense: 0, stamina: 16 });
    expect(r.poison).toBe(0);
    expect(brewResult({ hemlock: 1, yarrow: 1 }).poison).toBe(5);
    expect(elixirName(r.stats)).toBe("Elixir [Life 308 · Mana 200 · Stamina 16]");
    expect(elixirPrice(r.stats)).toBe(262);
  });

  it("more ingredients: harder brew, faster skill", () => {
    expect(brewChance(10, 1)).toBe(50);
    expect(brewChance(10, 5)).toBe(10);
    expect(brewChance(100, 1)).toBe(90);
    expect(brewSkillUpChance(10, 1)).toBe(0.5); // 1 herb at skill 10: 0.5%
    expect(brewSkillUpChance(10, 20)).toBe(10); // a full pot at skill 10: 10%
    expect(brewSkillUpChance(100, 20)).toBe(1); // every next point is harder
    expect(brewSkillUpChance(400, 1)).toBe(0.01);
  });

  it("drinking fills up to the max and stacks fight bonuses", () => {
    const c = { hp: 10, maxHp: 50, mana: 0, maxMana: 20, stamina: 5, maxStamina: 60, buffAttack: 10, buffDefense: 0 };
    expect(drinkEffect(c, { life: 100, mana: 5, attack: 20, defense: 0, stamina: 10 })).toEqual({
      hp: 50,
      mana: 5,
      stamina: 15,
      buffAttack: 30,
      buffDefense: 0,
    });
    expect(drinkEffect({ ...c, buffAttack: 490 }, { life: 0, mana: 0, attack: 50, defense: 0, stamina: 0 }).buffAttack).toBe(ALCHEMY.maxBuff);
  });

  it("the monster swings while you drink", () => {
    const hero = { hp: 3, strength: 1, attack: 1, agility: 1, defense: 0 };
    const hit = monsterBlow(hero, "bone_colossus", { int: (_: number, max: number) => max, chance: () => false });
    expect(hit.playerHp).toBe(0);
    expect(hit.lost).toBe(true);
  });
});
