import { describe, expect, it } from "vitest";
import {
  addExperience,
  applyStatPoints,
  checkCharacterName,
  isAlignment,
  startingStats,
} from "@/server/game/character";
import { STARTING_STATS } from "@/content/character";

describe("character names", () => {
  it("accepts normal names and makes a lowercase key", () => {
    expect(checkCharacterName("  Aria_7 ")).toEqual({ ok: true, name: "Aria_7", nameKey: "aria_7" });
  });

  it.each([
    ["ab", "too short"],
    ["a".repeat(17), "too long"],
    ["7Aria", "starts with a digit"],
    ["Ария", "not English"],
    ["Ar ia", "space"],
    ["Ar<ia>", "symbols"],
    ["Admin", "reserved"],
    ["SuperAdmin1", "contains reserved word"],
    ["GM", "reserved short"],
    [42, "not a string"],
  ])("rejects %s (%s)", (input, why) => {
    expect(checkCharacterName(input).ok, why).toBe(false);
  });

  it("does not block names that merely start like a short reserved word", () => {
    expect(checkCharacterName("Modest").ok).toBe(true);
    expect(checkCharacterName("Gmork").ok).toBe(true);
  });
});

describe("alignment", () => {
  it("knows the three alignments", () => {
    expect(isAlignment("LIGHT")).toBe(true);
    expect(isAlignment("DARK")).toBe(true);
    expect(isAlignment("EVIL")).toBe(false);
    expect(isAlignment("toString")).toBe(false);
  });
});

describe("starting stats", () => {
  it("starts at full health, mana and stamina", () => {
    const s = startingStats();
    expect(s.hp).toBe(STARTING_STATS.maxHp);
    expect(s.mana).toBe(STARTING_STATS.maxMana);
    expect(s.stamina).toBe(STARTING_STATS.maxStamina);
  });
});

describe("experience", () => {
  it("levels up and grants 5 points per level", () => {
    const start = { level: 1, xp: 0, statPoints: 0 };
    // Level 2 starts at 9 XP, level 3 at 36.
    expect(addExperience(start, 36)).toEqual({ level: 3, xp: 36, statPoints: 10, levelsGained: 2 });
  });

  it("no level-up for small amounts", () => {
    const s = { level: 3, xp: 36, statPoints: 0 };
    expect(addExperience(s, 5)).toMatchObject({ level: 3, statPoints: 0, levelsGained: 0 });
  });

  it("rejects negative or fractional XP", () => {
    expect(() => addExperience({ level: 1, xp: 0, statPoints: 0 }, -1)).toThrow();
    expect(() => addExperience({ level: 1, xp: 0, statPoints: 0 }, 1.5)).toThrow();
  });
});

describe("stat points", () => {
  it("applies points", () => {
    const res = applyStatPoints(5, { hp: 2, strength: 3 });
    expect(res).toEqual({
      ok: true,
      spent: 5,
      increments: { maxHp: 10, hp: 10, strength: 15, attack: 15 },
    });
  });

  it.each([
    [{ hp: 6 }, "more than available"],
    [{ hp: -1 }, "negative"],
    [{ hp: 1.5 }, "fraction"],
    [{ hp: "2" }, "string"],
    [{ gold: 1 }, "unknown stat"],
    [{ __proto__: 1 }, "prototype trick"],
    [{}, "nothing chosen"],
    [null, "null"],
    [[1, 2], "array"],
  ])("rejects %j (%s)", (allocation, why) => {
    expect(applyStatPoints(5, allocation).ok, why).toBe(false);
  });
});
