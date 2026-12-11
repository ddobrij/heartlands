import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MONSTERS } from "@/content/monsters";
import { BUILDINGS } from "@/content/world";
import { GEAR_KINDS } from "@/content/smithing";
import { BUILDING_ICON, GEAR_ICON, MONSTER_ICON, allIconNames } from "@/content/icons";

describe("icons", () => {
  it("every icon the game uses has its file, without the black background", () => {
    for (const name of allIconNames()) {
      const file = `public/icons/${name}.svg`;
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file, "utf8")).not.toContain("h512v512");
    }
  });

  it("every monster, building and gear kind has its own icon", () => {
    for (const k of Object.keys(MONSTERS)) expect(MONSTER_ICON[k], k).toBeTruthy();
    for (const k of Object.keys(BUILDINGS)) expect(BUILDING_ICON[k], k).toBeTruthy();
    for (const k of GEAR_KINDS) expect(GEAR_ICON[k], k).toBeTruthy();
  });

  it("the authors are credited", () => {
    expect(readFileSync("public/icons/CREDITS.txt", "utf8")).toContain("CC BY 3.0");
  });
});
