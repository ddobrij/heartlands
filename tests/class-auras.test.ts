import { describe, expect, it } from "vitest";
import { SPELLS, knownSpells, type SpellDef } from "@/content/spells";

const xpAura = (heroClass: string | null, mastery: string | null) =>
  knownSpells({ level: 60, heroClass, mastery })
    .map((k): SpellDef => SPELLS[k])
    .filter((s) => s.kind === "aura" && !!s.aura?.xp)
    .map((s) => s.aura?.xp);

describe("class auras", () => {
  it("War School for the class lines and two masteries, Learning for every mastery", () => {
    expect(xpAura("spellweaver", null)).toEqual([50]);
    expect(xpAura("sworn_blade", null)).toEqual([50]);
    expect(xpAura("wildborn", null)).toEqual([]);
    expect(xpAura(null, null)).toEqual([]);
    expect(xpAura("spellweaver", "starseer")).toEqual([250]);
    expect(xpAura("sworn_blade", "ironknight")).toEqual([50, 250]);
    expect(xpAura("wildborn", "pitfighter")).toEqual([50, 250]);
    expect(xpAura("wildborn", "spiritcaller")).toEqual([250]);
    expect(xpAura("grovekeeper", "pathfinder")).toEqual([250]);
  });
});
