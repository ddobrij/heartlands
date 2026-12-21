import { describe, expect, it } from "vitest";
import { gearBonus, wornSkill } from "@/server/game/smithing";
import { skillGear, skillNow, skillText } from "@/app/lib/skills";

const hero = { gear: [], art1: "gemlantern_bracelet", art2: "deepvein_ring", art3: null, heroClass: null, mastery: null, level: 40 };

describe("rings of the trades", () => {
  it("count in the mine and show on the hero", () => {
    expect(wornSkill(hero, 10, "delving")).toBe(14);
    expect(wornSkill(hero, 10, "mining")).toBe(12);
    const view = { gearBonus: gearBonus([], 1, hero), skills: { delving: 10, mining: 10, hunting: 5 } } as unknown as Parameters<typeof skillNow>[0];
    expect(skillNow(view, "delving")).toBe(14);
    expect(skillGear(view, "hunting")).toBe(0);
    expect(skillText(view, "delving")).toBe("14 (10 +4)");
  });
});
