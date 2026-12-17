import { describe, expect, it } from "vitest";
import { TAMING } from "@/content/taming";
import { attackRound, petStrike } from "@/server/game/combat";
import { activePet, canTame, petLeavesAt, tameChance } from "@/server/game/taming";

const fixed = (n: number) => ({ int: (min: number, max: number) => Math.min(max, Math.max(min, n)), chance: () => true });

describe("taming", () => {
  it("is harder for stronger monsters and stays in bounds", () => {
    expect(tameChance(10, "field_vole")).toBe(10); // skill / level, as in the old game
    expect(tameChance(10, "grey_wolf")).toBeLessThan(tameChance(10, "field_vole"));
    expect(tameChance(1, "road_bandit")).toBe(TAMING.minChance);
    expect(tameChance(1000, "field_vole")).toBe(TAMING.maxChance);
  });

  it("city animals cannot be tamed", () => {
    expect(canTame("cellar_rat")).toBe(false);
    expect(canTame("grey_wolf")).toBe(true);
  });

  it("a pet stays for a while and then leaves", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const until = petLeavesAt(10, now);
    expect(activePet("grey_wolf", until, now)).toBe("grey_wolf");
    expect(activePet("grey_wolf", until, new Date(until.getTime() + 1))).toBeNull();
    expect(activePet("nonsense", until, now)).toBeNull();
  });

  it("a pet never hits harder than half its owner's attack", () => {
    const target = { strength: 1, attack: 1, agility: 1, defense: 1 };
    expect(petStrike("road_bandit", 10, target, fixed(999)).damage).toBeLessThanOrEqual(5);
  });

  it("the pet joins the round", () => {
    const player = { strength: 5, attack: 5, agility: 5, defense: 5, hp: 50 };
    const round = attackRound(player, "tusked_boar", 90, fixed(5), "grey_wolf");
    expect(round.log.some((l) => l.startsWith("Your Grey Wolf"))).toBe(true);
  });
});
