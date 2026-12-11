import { describe, expect, it } from "vitest";
import { SETS } from "@/content/sets";
import { SIGNATURES } from "@/content/runes";
import { heroMagic, setBonus } from "@/server/game/sets";
import { gearBonus } from "@/server/game/smithing";

const piece = (kind: string, signature: string | null, equipped = true) => ({ kind, power: 10, equipped, durability: 10, signature, gems: [] });

describe("gear sets", () => {
  it("every set word is a real signature", () => {
    for (const w of Object.keys(SETS)) expect(SIGNATURES.some((s) => s.word === w)).toBe(true);
  });

  it("two pieces give half, three the full bonus", () => {
    expect(setBonus([piece("weapon", "HEART"), piece("armor", "HEART")]).bonus.life).toBe(50);
    expect(setBonus([piece("weapon", "HEART"), piece("armor", "HEART"), piece("shield", "HEART")]).bonus.life).toBe(100);
    expect(setBonus([piece("weapon", "HEART"), piece("armor", "HEART", false)]).bonus.life).toBe(0);
  });

  it("class sets work only for their class", () => {
    const gear = [piece("staff", "SPELLBOUND"), piece("armor", "SPELLBOUND"), piece("shield", "SPELLBOUND")];
    expect(setBonus(gear, "sworn_blade").magic).toBe(0);
    expect(setBonus(gear, "spellweaver").magic).toBe(20);
    expect(heroMagic({ heroClass: "spellweaver", mastery: null, gear })).toBe(40);
  });

  it("the set bonus is part of the gear bonus", () => {
    const gear = [piece("weapon", "DRAGON HEART"), piece("armor", "DRAGON HEART"), piece("shield", "DRAGON HEART")];
    expect(gearBonus(gear, 1, {}).life).toBeGreaterThanOrEqual(200);
  });
});
