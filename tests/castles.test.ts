import { describe, expect, it } from "vitest";
import { CASTLES, CASTLE_KEYS, CASTLE_TRAVEL_STAMINA, SIEGE, castleAt, castleHp, castleLuck, luckyChance, nextSiege, siegeNow } from "@/content/castles";
import { LANDMARKS } from "@/content/ahead";
import { MONSTERS } from "@/content/monsters";
import { worldTile } from "@/server/game/world";
import { RU } from "@/lib/i18n/ru";
import { ES } from "@/lib/i18n/es";

describe("castles", () => {
  it("eight castles, levels 1 to 8, luck and health grow with the level", () => {
    expect(CASTLE_KEYS).toHaveLength(8);
    expect(CASTLE_KEYS.map((k) => CASTLES[k].level).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(castleLuck("wolfcrest")).toBe(1);
    expect(castleLuck("frostwind")).toBe(8);
    expect(castleHp("frostwind")).toBe(8 * SIEGE.hpPerLevel);
  });

  it("stand on the world map as safe castle tiles, not as 'opens later' places", () => {
    for (const k of CASTLE_KEYS) {
      const t = worldTile(CASTLES[k].x, CASTLES[k].y);
      expect(t.castle).toBe(k);
      expect(t.safe).toBe(true);
      expect(t.landmark).toBeUndefined();
      expect(castleAt(CASTLES[k].x, CASTLES[k].y)).toBe(k);
      expect(LANDMARKS.some((l) => l.x === CASTLES[k].x && l.y === CASTLES[k].y)).toBe(false);
    }
    expect(castleAt(1, 1)).toBeNull();
  });

  it("gate and citadel give no experience", () => {
    expect(MONSTERS.castle_gate.xp).toBe(0);
    expect(MONSTERS.castle_citadel.xp).toBe(0);
  });
});

describe("siege schedule (Moscow time = UTC+3)", () => {
  // Friday 11 Dec 2026: the siege is 20:00–21:00 Moscow = 17:00–18:00 UTC.
  it("is on during the day's hour and off outside it", () => {
    expect(siegeNow(new Date("2026-12-11T16:59:00Z"))).toBeNull();
    const s = siegeNow(new Date("2026-12-11T17:30:00Z"));
    expect(s?.start.toISOString()).toBe("2026-12-11T17:00:00.000Z");
    expect(s?.end.toISOString()).toBe("2026-12-11T18:00:00.000Z");
    expect(siegeNow(new Date("2026-12-11T18:00:00Z"))).toBeNull();
  });

  it("each weekday has its own hour", () => {
    // Sunday 13 Dec: 15:00 Moscow = 12:00 UTC; Monday 14 Dec: 16:00 Moscow = 13:00 UTC.
    expect(siegeNow(new Date("2026-12-13T12:10:00Z"))).not.toBeNull();
    expect(siegeNow(new Date("2026-12-14T13:10:00Z"))).not.toBeNull();
    expect(siegeNow(new Date("2026-12-14T12:10:00Z"))).toBeNull();
  });

  it("finds the next siege, also across midnight in Moscow", () => {
    expect(nextSiege(new Date("2026-12-11T10:00:00Z")).start.toISOString()).toBe("2026-12-11T17:00:00.000Z");
    // After Friday's siege the next is Saturday 21:00 Moscow = 18:00 UTC.
    expect(nextSiege(new Date("2026-12-11T18:00:00Z")).start.toISOString()).toBe("2026-12-12T18:00:00.000Z");
    // 22:30 UTC on Friday is already Saturday 01:30 in Moscow.
    expect(nextSiege(new Date("2026-12-11T22:30:00Z")).start.toISOString()).toBe("2026-12-12T18:00:00.000Z");
    // During a siege, the current one.
    expect(nextSiege(new Date("2026-12-11T17:30:00Z")).start.toISOString()).toBe("2026-12-11T17:00:00.000Z");
  });
});

describe("luck", () => {
  it("adds to a chance, up to the cap", () => {
    expect(luckyChance(40, 3)).toBe(43);
    expect(luckyChance(89, 8)).toBe(SIEGE.luckCap);
    expect(luckyChance(95, 8)).toBe(95);
    expect(luckyChance(40, 0)).toBe(40);
    expect(luckyChance(0, 8)).toBe(0);
  });
});

describe("lucky dice", () => {
  it("add luck only to the first roll of an action (the success), never to skill growth", async () => {
    const { luckyRng } = await import("@/server/game/lucky-dice");
    // 0% stays 0% (luck never makes the impossible possible); then a 0% second roll stays 0%.
    const a = luckyRng(8);
    expect(a.chance(0)).toBe(false);
    expect(a.chance(0)).toBe(false);
    // The first roll is lifted: 92% + 8 luck → 100% … but capped at the higher of the chance and the cap.
    let firstHits = 0;
    let secondHits = 0;
    for (let i = 0; i < 400; i++) {
      const r = luckyRng(8);
      if (r.chance(1)) firstHits++; // 1% + 8 = 9%
      if (r.chance(1)) secondHits++; // plain 1%
    }
    expect(firstHits).toBeGreaterThan(secondHits);
  });

  it("helps every try when many are made at once", async () => {
    const { luckyTries } = await import("@/server/game/lucky-dice");
    const dice = luckyTries(50);
    let hits = 0;
    for (let i = 0; i < 1000; i++) if (dice.chance(1)) hits++; // 1% + 50 = 51%; with luck on the first try only, about 10
    expect(hits).toBeGreaterThan(350);
    expect(hits).toBeLessThan(650);
    expect(luckyTries(50).chance(0)).toBe(false);
  });

  it("clan members travel to their castle for 1 stamina, as to a house, in every language", () => {
    expect(CASTLE_TRAVEL_STAMINA).toBe(1);
    for (const line of [
      "Your clan's castles",
      "The clan banner calls you home. You stand before the walls of {0}.",
      "The key warms in your hand, and you stand at the door in {0}.",
      "A friend or a tenant with a key travels to that house from anywhere for {0} stamina, just like the owner (Teleport).",
    ]) {
      expect(RU[line]).toBeTruthy();
      expect(ES[line]).toBeTruthy();
    }
  });
});
