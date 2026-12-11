import { describe, expect, it } from "vitest";
import { RIPPER, ripperUpChance } from "@/content/monsters";

describe("ripper skill", () => {
  it("every next point is harder, and it stops at the cap", () => {
    expect(ripperUpChance(RIPPER.startSkill)).toBe(0.3);
    expect(ripperUpChance(50)).toBe(0.06);
    expect(ripperUpChance(100)).toBeLessThan(ripperUpChance(50));
    expect(ripperUpChance(RIPPER.maxSkill)).toBe(0);
  });
});
