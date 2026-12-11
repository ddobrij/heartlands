import { describe, expect, it } from "vitest";
import { SPELLS, knownSpells, type SpellDef } from "@/content/spells";

const xpAura = (heroClass: string | null, mastery: string | null) =>
  knownSpells({ level: 60, heroClass, mastery })
    .map((k): SpellDef => SPELLS[k])
    .filter((s) => s.kind === "aura" && !s.scroll)
    .map((s) => s.aura?.xp);

describe("class auras", () => {
  it("give each class its own experience bonus", () => {
    expect(xpAura("spellweaver", null)).toEqual([100]);
    expect(xpAura("spellweaver", "starseer")).toEqual([100]);
    expect(xpAura("spellweaver", "hexlord")).toEqual([88]);
    expect(xpAura("wildborn", "spiritcaller")).toEqual([120]);
    expect(xpAura("gravecaller", "bonelord")).toEqual([50]);
    expect(xpAura("grovekeeper", "pathfinder")).toEqual([44]);
    expect(xpAura("sworn_blade", null)).toEqual([]);
  });
});
