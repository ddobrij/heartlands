import { describe, expect, it, vi } from "vitest";
import { MASTERIES, isMasteryKey } from "@/content/classes";
import { SPECIAL } from "@/content/jewels";
import { SIGNATURES } from "@/content/runes";
import { SPELLS, duelSpell, hpCeiling, knownSpells, spellSchool, spellText, type SpellDef } from "@/content/spells";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";
import { makeTranslator } from "@/lib/i18n/translate";
import { drinkEffect } from "@/server/game/alchemy";
import { castRound } from "@/server/game/combat";
import { pvpStrike, type Duelist } from "@/server/game/duel";
import { gemBonus } from "@/server/game/jewels";
import { healTo } from "@/server/game/regen";
import { signatureBonus } from "@/server/game/runes";

vi.mock("server-only", () => ({}));

const all = (Object.values(SPELLS) as SpellDef[]).filter((s) => s.kind === "form");
const forms = all.filter((s) => isMasteryKey(s.for));
const classForms = all.filter((s) => !isMasteryKey(s.for));
const armour = (cls: string) => SIGNATURES.find((s) => s.cls === cls && s.kinds.includes("armor"))!;

describe("forms", () => {
  it("every mastery has exactly one, with the owner's numbers", () => {
    const power = Object.fromEntries(forms.map((s) => [s.for, s.power]));
    expect(power).toEqual({
      pathfinder: 85, ironknight: 70, duskwarden: 70, bonelord: 70, nightblade: 50, hexlord: 40, pitfighter: 40,
      starseer: 30, stormcaller: 30, soulbinder: 30, spiritcaller: 30, truthseeker: 30,
    });
    expect(forms.length).toBe(Object.keys(MASTERIES).length);
    for (const s of forms) expect(s.level).toBe(100);
    expect(Object.fromEntries(forms.map((s) => [s.for, s.cost]))).toEqual({
      truthseeker: 100, spiritcaller: 100, soulbinder: 100, stormcaller: 100, starseer: 100, pitfighter: 100,
      nightblade: 110, hexlord: 120, bonelord: 130, duskwarden: 130, ironknight: 130, pathfinder: 145,
    });
  });
  it("opens at level 100 for its mastery only and stays out of duels", () => {
    const at = (level: number, mastery: string | null) => knownSpells({ level, heroClass: "wildborn", mastery }).filter((k) => SPELLS[k].kind === "form");
    expect(at(99, "pathfinder")).toEqual([]);
    expect(at(100, "pathfinder")).toEqual(["spirit_of_the_wilds"]);
    expect(at(300, null)).toEqual([]);
    for (const s of forms) expect(duelSpell(s)).toBe(false);
  });
  it("Grovekeepers, Lightwardens and Gravecallers have a weaker one from level 50, until a mastery", () => {
    expect(classForms.map((s) => [s.for, s.power, s.cost, s.level])).toEqual([
      ["grovekeeper", 20, 40, 50],
      ["lightwarden", 20, 40, 50],
      ["gravecaller", 20, 40, 50],
    ]);
    const at = (level: number, heroClass: string, mastery: string | null = null) => knownSpells({ level, heroClass, mastery }).filter((k) => SPELLS[k].kind === "form");
    expect([at(49, "grovekeeper"), at(50, "grovekeeper"), at(150, "lightwarden"), at(99, "gravecaller")]).toEqual([[], ["oaken_hide"], ["dawnlit_mail"], ["grave_shroud"]]);
    expect(at(99, "wildborn")).toEqual([]);
    // A mastery takes the class form away and brings its own.
    expect(at(100, "grovekeeper", "stormcaller")).toEqual(["heart_of_the_storm"]);
    expect(hpCeiling({ maxHp: 1000, heroClass: "grovekeeper", mastery: null })).toBe(1200);
    expect(hpCeiling({ maxHp: 1000, heroClass: "grovekeeper", mastery: "stormcaller" })).toBe(1300);
    expect(hpCeiling({ maxHp: 1000, heroClass: "wildborn", mastery: null })).toBe(1000);
    expect(hpCeiling({ maxHp: 1000, heroClass: null, mastery: null })).toBe(1000);
    for (const s of classForms) expect(duelSpell(s)).toBe(false);
    expect(classForms.map(spellSchool)).toEqual(["Grovekeeper", "Lightwarden", "Gravecaller"]);
  });
  it("health above the maximum stays, and never passes the form's own top", async () => {
    const { hpSettle } = await import("@/server/game/character-view");
    const now = new Date();
    const hero = { hp: 1800, maxHp: 1000, hpUpdatedAt: new Date(now.getTime() - 3_600_000), heroClass: "wildborn", mastery: "pathfinder" as string | null };
    expect(hpCeiling(hero)).toBe(1850);
    expect(hpSettle(hero, now).value).toBe(1800);
    expect(hpSettle({ ...hero, hp: 5000 }, now).value).toBe(1850);
    expect(hpSettle({ ...hero, mastery: null }, now).value).toBe(1000);
    expect(hpSettle({ ...hero, aura: "regeneration", auraUntil: new Date(now.getTime() + 60_000) }, now).value).toBe(1800);
  });
  it("healing neither adds to a form nor cuts it", () => {
    expect([healTo(500, 1000, 200), healTo(900, 1000, 200), healTo(1300, 1000, 200)]).toEqual([700, 1000, 1300]);
    const hero = { hp: 1300, maxHp: 1000, mana: 0, maxMana: 10, stamina: 0, maxStamina: 10, buffAttack: 0, buffDefense: 0 };
    expect(drinkEffect(hero, { life: 50, mana: 0, stamina: 0, attack: 0, defense: 0 }).hp).toBe(1300);
    const f = { strength: 10, attack: 10, agility: 10, defense: 10, hp: 1300, maxHp: 1000, asleep: true };
    const rng = { int: (a: number) => a, chance: () => false };
    expect(castRound(f, SPELLS.leech, 1, "ogre_brute", 9999, rng).playerHp).toBe(1300);
    expect(castRound(f, SPELLS.mend, 1, "ogre_brute", 9999, rng).playerHp).toBe(1300);
  });
});

describe("Absorption", () => {
  it("grows with the piece's level up to its full share", () => {
    for (const cls of ["ironknight", "duskwarden", "bonelord", "pathfinder"])
      expect([100, 200, 300, 400].map((l) => signatureBonus(armour(cls).word, l).absorb)).toEqual([20, 40, 60, 60]);
    expect([100, 200, 300].map((l) => signatureBonus(armour("nightblade").word, l).absorb)).toEqual([7, 13, 20]);
    expect(SIGNATURES.filter((s) => s.absorb).length).toBe(5);
  });
  it("works only for the class of the word", () => {
    const gear = [{ equipped: true, level: 300, signature: armour("ironknight").word, gems: [] }];
    expect(gemBonus(gear, { heroClass: "sworn_blade", mastery: "ironknight" }).absorb).toBe(60);
    expect(gemBonus(gear, { heroClass: "sworn_blade", mastery: "nightblade" }).absorb).toBe(0);
  });
  it("takes its share of a spell in the wilds, never above the cap, and nothing of a blow", () => {
    const me: Duelist = { name: "A", strength: 100, attack: 100, agility: 100, defense: 100, maxHp: 100_000, maxMana: 0, maxStamina: 0, power: 10, spells: [] };
    const rng = { int: () => 100, chance: () => false };
    const hit = (absorb: number, spell: SpellDef | null) => pvpStrike(me, { ...me, name: "B", absorb }, spell, rng).damage;
    expect(hit(0, SPELLS.firebolt)).toBe(300);
    expect(hit(40, SPELLS.firebolt)).toBe(180);
    expect(hit(99, SPELLS.firebolt)).toBe((300 * (100 - SPECIAL.absorbMax)) / 100);
    expect(hit(60, null)).toBe(hit(0, null));
  });
  it("Pathfinder gear also gives Life and Accuracy", () => {
    expect(armour("pathfinder").bonus.life).toBe(300);
    expect(SIGNATURES.find((s) => s.cls === "pathfinder" && s.kinds.includes("weapon"))!.bonus.accuracy).toBe(30);
    expect(SIGNATURES.find((s) => s.cls === "pathfinder" && s.kinds.includes("bow"))!.bonus.accuracy).toBe(20);
  });
});

describe("texts", () => {
  it("are in Russian and Spanish", () => {
    for (const tr of [makeTranslator(RU), makeTranslator(ES)])
      for (const s of all) for (const t of [s.name, s.description, spellText(s), `${spellText(s)}.`, `${s.name}: +120 health, until it is knocked off you.`]) expect(tr(t), t).not.toBeNull();
  });
});
