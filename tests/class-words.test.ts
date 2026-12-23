import { describe, expect, it } from "vitest";
import { CLASSES, MASTERIES } from "@/content/classes";
import { LETTERS, SIGNATURES } from "@/content/runes";
import { gemBonus } from "@/server/game/jewels";
import { sigFor, signLevel } from "@/server/game/runes";

const classWords = SIGNATURES.filter((s) => s.cls);

describe("class signatures", () => {
  it("every class and mastery has its own words, spelled with real runes", () => {
    for (const k of [...Object.keys(CLASSES), ...Object.keys(MASTERIES)]) expect(classWords.filter((s) => s.cls === k).length).toBeGreaterThanOrEqual(2);
    for (const s of classWords) for (const ch of s.word) expect(LETTERS).toContain(ch);
    expect(new Set(SIGNATURES.map((s) => s.word)).size).toBe(SIGNATURES.length);
  });

  it("only the class line can use them", () => {
    const sig = classWords.find((s) => s.cls === "pitfighter")!;
    expect(sigFor(sig, { heroClass: "wildborn", mastery: "pitfighter" })).toBe(true);
    expect(sigFor(sig, { heroClass: "wildborn", mastery: null })).toBe(false);
    const base = classWords.find((s) => s.cls === "wildborn")!;
    expect(sigFor(base, { heroClass: "wildborn", mastery: "pitfighter" })).toBe(true);
    expect(sigFor(base, { heroClass: "spellweaver", mastery: null })).toBe(false);
  });

  it("the bonus works only for the right class and adds no levels", () => {
    const sig = classWords.find((s) => s.cls === "spellweaver")!;
    const gear = [{ equipped: true, signature: sig.word, gems: [] }];
    expect(gemBonus(gear, { heroClass: "spellweaver" }).mana).toBeGreaterThan(0);
    expect(gemBonus(gear, { heroClass: "wildborn" }).mana).toBe(0);
    expect(signLevel(sig.word)).toBe(0);
  });
});

describe("Starseer and Stormcaller gear", () => {
  it("each full set gives Life +300 and Agility +300 besides its own bonus", () => {
    for (const cls of ["starseer", "stormcaller"]) {
      const sum = (k: "life" | "agility") => classWords.filter((s) => s.cls === cls).reduce((n, s) => n + (s.bonus[k] ?? 0), 0);
      expect([sum("life"), sum("agility")]).toEqual([300, 300]);
    }
  });
});

describe("Nightblade gear", () => {
  it("the knife burns for up to 555; two knives and the cloak add up", () => {
    const [knife, cloak] = ["QUIET CURVED KNIFE OF THE MASKED SHADOWS", "THE VENOM SOAKED CLOAK OF THE NIGHTBLADE"].map((signature) => ({ equipped: true, signature, gems: [] }));
    const hero = { heroClass: "sworn_blade", mastery: "nightblade" };
    expect(gemBonus([knife], hero).poison).toBe(555);
    expect(gemBonus([knife, knife, cloak], hero).poison).toBe(1310);
  });
});

describe("runes and poison", () => {
  it("never share a weapon, whichever comes first; gloves still take poison", async () => {
    const { poisonBlock } = await import("@/server/game/smithing");
    const { canSign } = await import("@/server/game/runes");
    const sig = classWords.find((s) => s.word.startsWith("QUIET CURVED KNIFE"))!;
    for (const kind of ["weapon", "bow", "staff"]) {
      expect(poisonBlock({ kind, poison: 0, signature: sig.word })).toBe("Signed pieces cannot be poisoned.");
      expect(poisonBlock({ kind, poison: 0, signature: null })).toBeNull();
    }
    expect(poisonBlock({ kind: "gloves", poison: 0, signature: null })).toBeNull();
    expect(poisonBlock({ kind: "gloves", poison: 500, signature: null })).toBeNull();
    expect(poisonBlock({ kind: "gloves", poison: 1000, signature: null })).toMatch(/most poison/);
    expect(poisonBlock({ kind: "hat", poison: 0, signature: null })).not.toBeNull();
    expect(canSign({ kind: "weapon", gems: [], signature: null, poison: 10 }, sig)).toBe("Poisoned pieces cannot be signed.");
  });
});

describe("rare gear bonuses", () => {
  const always = { int: (a: number) => a, chance: () => true };
  const never = { int: (a: number) => a, chance: () => false };
  it("accuracy lowers the foe's dodge and raises crits", async () => {
    const { missChance, critChance } = await import("@/server/game/combat");
    const a = { strength: 100, attack: 100, agility: 100, defense: 100 };
    const quick = { ...a, agility: 400 };
    expect(missChance(a, quick)).toBe(11); // 1 + √400 − √100
    expect(missChance({ ...a, accuracy: 10 }, quick)).toBe(6);
    expect(critChance({ ...a, strength: 400 }, a)).toBe(11); // 1 + √400 − √100
    expect(critChance(a, { ...a, strength: 10_000 })).toBe(0);
    expect(missChance(a, { ...a, agility: 10_000 })).toBe(25);
    expect(critChance({ ...a, accuracy: 20 }, a)).toBe(critChance(a, a) + 5);
  });
  it("block stops a blow, never above the cap", async () => {
    const { blocks } = await import("@/server/game/combat");
    expect(blocks({ strength: 1, attack: 1, agility: 1, defense: 1 }, always)).toBe(false);
    expect(blocks({ strength: 1, attack: 1, agility: 1, defense: 1, block: 99 }, always)).toBe(true);
    expect(blocks({ strength: 1, attack: 1, agility: 1, defense: 1, block: 20 }, never)).toBe(false);
  });
  it("reflect throws damage back, capped", async () => {
    const { reflected } = await import("@/server/game/combat");
    expect(reflected({ strength: 1, attack: 1, agility: 1, defense: 1, reflect: 20 }, 100)).toBe(20);
    expect(reflected({ strength: 1, attack: 1, agility: 1, defense: 1, reflect: 90 }, 100)).toBe(40);
  });
  it("ripper makes drops more likely", async () => {
    const { rollDrops } = await import("@/server/game/combat");
    const seen: number[] = [];
    const spy = { int: (a: number) => a, chance: (p: number) => (seen.push(p), false) };
    rollDrops("ice_troll", spy, 0);
    rollDrops("ice_troll", spy, 100);
    expect(seen[1]).toBe(Math.min(100, seen[0] * 2));
  });
  it("knowledge on class gear adds spell power only for that class", async () => {
    const { heroSpellPower } = await import("@/server/game/smithing");
    const orb = { kind: "staff", power: 10, durability: 10, equipped: true, signature: "ORB OF THUNDER SPIRITS FOR A STORMCALLER", gems: [] };
    const storm = { energy: 10, knowledge: 10, heroClass: "grovekeeper", mastery: "stormcaller" };
    const mage = { energy: 10, knowledge: 10, heroClass: "spellweaver", mastery: null };
    expect(heroSpellPower({ ...storm, gear: [orb] })).toBeGreaterThan(heroSpellPower({ ...storm, gear: [] }));
    expect(heroSpellPower({ ...mage, gear: [orb] })).toBe(heroSpellPower({ ...mage, gear: [] }));
  });

  it("worn artifacts with Knowledge make spells stronger", async () => {
    const { heroSpellPower } = await import("@/server/game/smithing");
    const hero = { energy: 10, knowledge: 10, heroClass: null, mastery: null, gear: [] };
    expect(heroSpellPower({ ...hero, art1: "dragonbone_ring_of_the_owl" })).toBeGreaterThan(heroSpellPower(hero));
  });
});

describe("Pathfinder gift", () => {
  it("Pathfinder always has Accuracy and Ripper", async () => {
    const { gearBonus } = await import("@/server/game/smithing");
    expect(gearBonus([], 1, { heroClass: "grovekeeper", mastery: "pathfinder" })).toMatchObject({ accuracy: 25, ripper: 100 });
    expect(gearBonus([], 1, { heroClass: "grovekeeper", mastery: "stormcaller" })).toMatchObject({ accuracy: 0, ripper: 0 });
  });
});
