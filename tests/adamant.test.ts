import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { ALL_ORES } from "@/content/smithing";
import { materialPower } from "@/server/game/smithing";

describe("adamant and champion's hide", () => {
  it("adamant fits blades and armour and beats every ore", () => {
    expect(materialPower("adamant_ingot", "attack")).toBe(30);
    expect(materialPower("adamant_ingot", "defense")).toBe(30);
    expect(materialPower("starsteel_ore", "defense")).toBeNull();
    for (const k of ALL_ORES) expect((ITEMS[k] as { metal: { power: number } }).metal.power).toBeLessThan(30);
  });

  it("smelting takes all twenty ores and not the ingot itself", () => {
    expect(ALL_ORES.length).toBe(20);
    expect(ALL_ORES).not.toContain("adamant_ingot");
  });

  it("champion's hide is the strongest leather", () => {
    const hides = Object.keys(ITEMS).map((k) => materialPower(k as keyof typeof ITEMS, "hide") ?? 0);
    expect(Math.max(...hides)).toBe(materialPower("champion_hide", "hide"));
  });
});
