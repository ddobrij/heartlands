import { describe, expect, it } from "vitest";
import { HUNTING } from "@/content/monsters";
import { rollEncounter } from "@/server/game/combat";

describe("stepping back onto the tile you just left", () => {
  it("meets monsters 80% less often", () => {
    const asked: number[] = [];
    const rng = { int: (a: number) => a, chance: (p: number) => (asked.push(p), false) };
    rollEncounter(40, 40, rng);
    rollEncounter(40, 40, rng, true);
    expect(asked[0]).toBe(9);
    expect(asked[1]).toBeCloseTo(9 * 0.2);
  });

  it("Hunting sets the encounter chance: 3 × √skill", () => {
    const asked: number[] = [];
    const rng = { int: (a: number) => a, chance: (p: number) => (asked.push(p), false) };
    rollEncounter(40, 40, rng, false, 100);
    rollEncounter(40, 40, rng, false, HUNTING.maxSkill);
    expect(asked).toEqual([30, 67]);
  });
});
