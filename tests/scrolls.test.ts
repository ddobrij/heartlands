import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { SCROLL_SPELLS, SPELLS, duelSpell, knownSpells, scrollItem, scrollSpell, spellText, type SpellDef } from "@/content/spells";
import { attackRound, rollScroll } from "@/server/game/combat";
import { auraNow, castPoison, summonOf, testCastMark } from "@/server/game/auras";

const fixed = (int: number, chance: boolean) => ({ int: (a: number, b: number) => Math.min(b, Math.max(a, int)), chance: () => chance });
const hero = { strength: 50, attack: 60, agility: 30, defense: 40, hp: 100, maxHp: 200 };

describe("scrolls", () => {
  it("the owner's test: five casts of War School with both pieces worn give +230% and poison; the sixth and all others are plain", () => {
    const id = "cmxg7fft1000007jqbm9u66x6";
    const during = new Date("2026-12-24T10:00:00Z");
    const gear = [
      { id: "cmxximywm004o08jurprutx7g", equipped: true, poison: 0 },
      { id: "cmxz2cwq3002b08kxv6zb7r7f", equipped: true, poison: 0 },
      { id: "other", equipped: true, poison: 0 },
    ];
    const quests: string[] = ["some_quest"];
    for (let n = 1; n <= 6; n++) {
      const auraUntil = new Date(during.getTime() + n * 1000);
      const mark = testCastMark({ id, quests, gear }, "war_school", auraUntil);
      expect(mark !== null).toBe(n <= 5);
      if (mark) quests.push(mark);
      const c = { aura: "war_school", auraUntil, quests: [...quests] };
      expect(auraNow(c, during)).toEqual({ xp: n <= 5 ? 230 : 50 });
      expect(castPoison(c, gear, during).map((g) => g.poison)).toEqual(n <= 5 ? [500, 500, 0] : [0, 0, 0]);
      expect(auraNow(c, auraUntil)).toBeNull();
      expect(castPoison(c, gear, auraUntil)).toBe(gear);
    }
    // Not counted: another hero, another aura, a piece taken off.
    const until = new Date(during.getTime() + 60_000);
    expect(testCastMark({ id: "someone", quests: [], gear }, "war_school", until)).toBeNull();
    expect(testCastMark({ id, quests: [], gear }, "greed", until)).toBeNull();
    expect(testCastMark({ id, quests: [], gear: gear.map((g, i) => ({ ...g, equipped: i > 0 })) }, "war_school", until)).toBeNull();
    // A piece taken off during the cast loses its poison.
    const running = { aura: "war_school", auraUntil: until, quests: [`test_war_school:${until.getTime()}`] };
    expect(castPoison(running, gear.map((g, i) => ({ ...g, equipped: i > 0 })), during).map((g) => g.poison)).toEqual([0, 500, 0]);
  });

  it("every scroll spell has its scroll item, and back", () => {
    expect(SCROLL_SPELLS.length).toBe(6);
    for (const k of SCROLL_SPELLS) {
      expect(scrollItem(k) in ITEMS).toBe(true);
      expect(scrollSpell(scrollItem(k))).toBe(k);
      expect(spellText(SPELLS[k])).toMatch(/mana$/);
    }
    expect(scrollSpell("scroll_spark")).toBeNull();
    expect(scrollSpell("wolf_pelt")).toBeNull();
  });

  it("you know a scroll spell only after reading it; once read it stays known", () => {
    expect(knownSpells({ level: 60, heroClass: null, mastery: null })).not.toContain("greed");
    expect(knownSpells({ level: 60, heroClass: null, mastery: null, scrolls: ["greed"] })).toContain("greed");
    expect(knownSpells({ level: 5, heroClass: null, mastery: null, scrolls: ["greed"] })).toContain("greed");
  });

  it("experience auras: War School for five class lines and two masteries, Learning for every mastery", () => {
    const knows = (level: number, heroClass: string | null, mastery: string | null) => knownSpells({ level, heroClass, mastery });
    expect(knows(25, "sworn_blade", null)).toContain("war_school");
    expect(knows(24, "sworn_blade", null)).not.toContain("war_school");
    expect(knows(60, "wildborn", null)).not.toContain("war_school");
    expect(knows(60, null, null)).not.toContain("war_school");
    expect(knownSpells({ level: 25, heroClass: null, mastery: null, scrolls: ["war_school"] })).toContain("war_school");
    expect(knownSpells({ level: 60, heroClass: "wildborn", mastery: "spiritcaller", scrolls: ["war_school"] })).toContain("war_school");
    expect(knownSpells({ level: 16, heroClass: null, mastery: null, scrolls: ["war_school"] })).toContain("war_school");
    expect(knownSpells({ level: 23, heroClass: "gravecaller", mastery: null, scrolls: ["war_school"] })).toContain("war_school");
    expect(knows(60, "sworn_blade", "ironknight")).toContain("war_school");
    expect(knows(60, "wildborn", "pitfighter")).toContain("war_school");
    expect(knows(60, "sworn_blade", "nightblade")).not.toContain("war_school");
    expect(knows(60, "spellweaver", "hexlord")).not.toContain("war_school");
    expect(knows(60, "spellweaver", "hexlord")).toContain("learning");
    expect(knows(49, "spellweaver", "hexlord")).not.toContain("learning");
    expect(knows(60, "spellweaver", null)).not.toContain("learning");
    expect(knows(60, null, null)).not.toContain("learning");
    expect(SPELLS.learning.aura).toEqual({ xp: 250 });
    expect(SPELLS.war_school.aura).toEqual({ xp: 50 });
    expect(scrollSpell("scroll_war_school")).toBe("war_school");
    expect(knownSpells({ level: 60, heroClass: null, mastery: null, scrolls: ["learning"] })).not.toContain("learning");
  });

  it("scrolls never hold a mastery's spells, auras or strikes", () => {
    for (const k of SCROLL_SPELLS) {
      const s: SpellDef = SPELLS[k];
      expect(s.anyMastery).toBeFalsy();
      expect(["all", "spellweaver", "sworn_blade", "lightwarden", "gravecaller", "wildborn", "grovekeeper"]).toContain(s.for);
    }
    expect(SCROLL_SPELLS).not.toContain("learning");
    for (const gone of ["hunter", "war_totem", "thorns", "wisdom", "guardian", "berserker_form", "beast_form", "storm_lord_form", "summon_shade"]) {
      expect(gone in SPELLS).toBe(false);
    }
  });

  it("the Door: its class lines know it from level 15, anyone else from its scroll", () => {
    expect(knownSpells({ level: 15, heroClass: "grovekeeper", mastery: null })).toContain("door");
    expect(knownSpells({ level: 15, heroClass: "wildborn", mastery: "spiritcaller" })).toContain("door");
    expect(knownSpells({ level: 14, heroClass: "spellweaver", mastery: null })).not.toContain("door");
    expect(knownSpells({ level: 30, heroClass: "sworn_blade", mastery: null })).not.toContain("door");
    expect(knownSpells({ level: 30, heroClass: "sworn_blade", mastery: null, scrolls: ["door"] })).toContain("door");
    expect(duelSpell(SPELLS.door)).toBe(false);
  });

  it("auras, forms and summons stay out of duels", () => {
    expect(duelSpell(SPELLS.greed)).toBe(false);
    expect(duelSpell(SPELLS.summon_wolf)).toBe(false);
    expect(duelSpell(SPELLS.firebolt)).toBe(true);
  });

  it("an aura works until it fades", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const later = new Date("2026-01-01T12:10:00Z");
    expect(auraNow({ aura: "greed", auraUntil: later }, now)).toEqual({ gold: 100 });
    expect(auraNow({ aura: "greed", auraUntil: now }, now)).toBeNull();
    expect(auraNow({ aura: null, auraUntil: later }, now)).toBeNull();
  });

  it("a summoned creature strikes after you", () => {
    const helper = summonOf({ summon: "summon_golem", summonTurns: 3 });
    expect(helper).toEqual({ name: "Stone Golem", share: 45 });
    expect(summonOf({ summon: "summon_golem", summonTurns: 0 })).toBeNull();
    const r = attackRound(hero, "moss_slug", 1000, fixed(60, false), null, helper);
    expect(r.log.some((l) => l.startsWith("Your Stone Golem hits the Moss Slug"))).toBe(true);
  });

  it("scrolls drop only near the monster's level", () => {
    const always = { int: (a: number) => a, chance: () => true };
    const lowest = rollScroll(5, always);
    expect(rollScroll(1, always)).toBeNull();
    expect(lowest).toBe(scrollItem(SCROLL_SPELLS.find((k) => SPELLS[k].level <= 15)!));
    expect(rollScroll(5, { ...always, chance: () => false })).toBeNull();
    for (let l = 5; l < 60; l += 7) {
      const item = rollScroll(l, { int: (_a: number, b: number) => b, chance: () => true });
      expect(SPELLS[scrollSpell(item!)!].level).toBeLessThanOrEqual(l + 10);
    }
  });
});
