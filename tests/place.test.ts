import { describe, expect, it } from "vitest";
import { PVP, cityLockLeft, placeKey, pvpRefusal } from "@/content/place";
import { duel, type Duelist } from "@/server/game/duel";

const now = new Date("2026-12-11T12:00:00Z");

describe("place feed and fights between heroes", () => {
  it("each place has its own key", () => {
    const base = { inCity: false, city: "hearthmere", x: 3, y: -2, insideMine: null };
    expect(placeKey(base)).toBe("w:3:-2");
    expect(placeKey({ ...base, insideMine: "copper" })).toBe("m:3:-2");
    expect(placeKey({ ...base, inCity: true })).toBe("c:hearthmere:3:-2");
  });

  it("anyone may attack anyone outside cities, one attack every few seconds", () => {
    expect(pvpRefusal({ lastPvpAt: null }, false, now)).toBeNull();
    expect(pvpRefusal({ lastPvpAt: null }, true, now)).toMatch(/do not fight here/);
    expect(pvpRefusal({ lastPvpAt: new Date(now.getTime() - 4_000) }, false, now)).toMatch(/6 s/);
    expect(pvpRefusal({ lastPvpAt: new Date(now.getTime() - PVP.cooldownSeconds * 1000) }, false, now)).toBeNull();
  });

  it("a beaten hero stays in the city for a while", () => {
    expect(cityLockLeft(null, now)).toBe(0);
    expect(cityLockLeft(new Date(now.getTime() + PVP.cityLockMinutes * 60_000), now)).toBe(PVP.cityLockMinutes * 60);
    expect(cityLockLeft(new Date(now.getTime() - 1000), now)).toBe(0);
  });

  it("a duel in the wilds starts from current health and reports what is left", () => {
    const hero = (name: string, hp?: number): Duelist => ({
      name, strength: 20, attack: 20, agility: 10, defense: 10, block: 0, maxHp: 200, maxMana: 0, maxStamina: 0, power: 1, spells: [], hp,
    } as unknown as Duelist);
    let i = 0;
    const rng = { int: (a: number, b: number) => (i++ % 2 ? a : b), chance: () => false, float: () => 0.5 } as never;
    const r = duel(hero("A", 200), hero("B", 5), rng);
    expect(r.winner).toBe(0);
    expect(r.hpLeft[1]).toBe(0);
    expect(r.hpLeft[0]).toBeGreaterThan(0);
  });
});
