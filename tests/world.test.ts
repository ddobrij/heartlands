import { CITY_DEFS, type CityKey } from "@/content/world";
import { atBuilding, cityAnimals } from "@/server/game/world";
import { LANDMARKS } from "@/content/ahead";
import { describe, expect, it } from "vitest";
import { BUILDINGS, CITIES, OPEN_RADIUS, PLACES, WORLD_LIMIT } from "@/content/world";
import {
  blockedReason,
  cityTile,
  currentStamina,
  describeTile,
  exits,
  formatCoords,
  isDirection,
  secondsToNextStamina,
  settleStamina,
  step,
  worldTile,
} from "@/server/game/world";

const T0 = new Date("2026-12-09T12:00:00Z");
const later = (seconds: number) => new Date(T0.getTime() + seconds * 1000);
/** A hero on the world map (inCity: false) or in the capital. */
const hero = (x: number, y: number, stamina = 60, inCity = false) => ({
  x,
  y,
  inCity,
  stamina,
  maxStamina: 60,
  staminaUpdatedAt: T0,
});

describe("two maps", () => {
  it("the capital has its own map with buildings", () => {
    expect(cityTile(BUILDINGS.inn.x, BUILDINGS.inn.y).building).toBe("inn");
    expect(cityTile(0, 0).title).toBe("Town Square");
    expect(describeTile({ x: 0, y: 0, inCity: true }).title).toBe("Town Square");
  });

  it("on the world map the whole capital is the tile [0, 0]", () => {
    expect(worldTile(0, 0).capital).toBe(true);
    expect(describeTile({ x: 0, y: 0, inCity: false }).capital).toBe(true);
    expect(worldTile(1, 0).capital).toBeUndefined();
  });

  it("the world map is 600 × 600 and everything fits on it", () => {
    expect(WORLD_LIMIT * 2).toBe(600);
    for (const c of [...CITIES, ...PLACES, ...LANDMARKS]) {
      expect(Math.max(Math.abs(c.x), Math.abs(c.y))).toBeLessThanOrEqual(WORLD_LIMIT);
    }
  });

  it("places that open later are safe and marked", () => {
    const t = worldTile(LANDMARKS[0].x, LANDMARKS[0].y);
    expect(t.landmark).toBe(true);
    expect(t.safe).toBe(true);
  });

  it("describes the same wild tile the same way every time", () => {
    expect(worldTile(9, 11)).toEqual(worldTile(9, 11));
    expect(worldTile(9, 11).zone).toBe("wilds");
  });

  it("mines are on the world map", () => {
    for (const p of PLACES) expect(worldTile(p.x, p.y).mine).toBe(p.mine);
  });

  it("no two buildings share a tile", () => {
    const spots = Object.values(BUILDINGS).map((b) => `${b.x},${b.y}`);
    expect(new Set(spots).size).toBe(spots.length);
  });
});

describe("walking", () => {
  it("a step in the city costs 1 stamina too", () => {
    expect(step(hero(0, 0, 10, true), "n", T0)).toMatchObject({ ok: true, x: 0, y: 1, stamina: 9 });
    expect(step(hero(0, 0, 0, true), "n", T0)).toMatchObject({ ok: false });
  });

  it("cannot climb the city wall", () => {
    expect(step(hero(3, 0, 60, true), "e", T0).ok).toBe(false);
    expect(step(hero(BUILDINGS.gate.x, BUILDINGS.gate.y, 60, true), "s", T0).ok).toBe(false);
  });

  it("walks out from the capital's tile on the world map", () => {
    expect(step(hero(0, 0), "s", T0)).toMatchObject({ ok: true, x: 0, y: -1, stamina: 59 });
  });

  it("costs 1 stamina per step outside", () => {
    expect(step(hero(5, -10, 7), "e", T0)).toMatchObject({ ok: true, x: 6, stamina: 6 });
  });

  it("stops when exhausted", () => {
    expect(step(hero(5, -10, 0), "e", T0).ok).toBe(false);
  });

  it("the whole map is open, up to its edge", () => {
    expect(OPEN_RADIUS).toBe(WORLD_LIMIT);
    expect(step(hero(OPEN_RADIUS, -10), "e", T0).ok).toBe(false);
    expect(blockedReason({ x: 0, y: -WORLD_LIMIT, inCity: false }, { x: 0, y: -WORLD_LIMIT - 1 })).toMatch(/edge/);
  });

  it("every city has a gate on the world map and the same town layout", () => {
    for (const k of Object.keys(CITY_DEFS) as CityKey[]) {
      const t = worldTile(CITY_DEFS[k].x, CITY_DEFS[k].y);
      expect(t.city).toBe(k);
      expect(t.safe).toBe(true);
      expect(cityTile(BUILDINGS.cartographer.x, BUILDINGS.cartographer.y, k).building).toBe("cartographer");
      expect(cityTile(BUILDINGS.bank.x, BUILDINGS.bank.y, k).building).toBe("bank");
    }
    // The forge, engraver and shelter are only in the capital.
    expect(cityTile(BUILDINGS.smithy.x, BUILDINGS.smithy.y, "elmswatch").building).toBeUndefined();
    expect(atBuilding({ x: BUILDINGS.smithy.x, y: BUILDINGS.smithy.y, inCity: true, city: "elmswatch" }, "smithy")).toBe(false);
    expect(atBuilding({ x: BUILDINGS.smithy.x, y: BUILDINGS.smithy.y, inCity: true, city: "hearthmere" }, "smithy")).toBe(true);
    expect(cityAnimals(1, 0, "elmswatch")).toEqual([]);
  });

  it("knows which directions are open", () => {
    expect(Object.values(exits({ x: 0, y: 0, inCity: true })).every(Boolean)).toBe(true);
    expect(exits({ x: 3, y: 0, inCity: true }).e).toBe(false);
    expect(Object.values(exits({ x: 0, y: 0, inCity: false })).every(Boolean)).toBe(true);
  });

  it("validates directions", () => {
    expect(isDirection("ne")).toBe(true);
    expect(isDirection("up")).toBe(false);
    expect(isDirection("constructor")).toBe(false);
  });
});

describe("stamina", () => {
  it("comes back by itself, 1 point every 30 s, but only up to 11", () => {
    const h = hero(5, -10, 0);
    expect(currentStamina(h, later(29))).toBe(0);
    expect(currentStamina(h, later(30))).toBe(1);
    expect(currentStamina(h, later(11 * 30))).toBe(11);
    expect(currentStamina(h, later(1_000_000))).toBe(11);
    expect(secondsToNextStamina(h, later(40))).toBe(20);
    expect(secondsToNextStamina(h, later(1_000_000))).toBe(0);
  });

  it("11 and more stay as they are", () => {
    for (const n of [11, 12, 40, 60]) {
      expect(currentStamina(hero(5, -10, n), later(1_000_000))).toBe(n);
      expect(settleStamina(hero(5, -10, n), later(1_000_000))).toEqual({ value: n, updatedAt: later(1_000_000) });
      expect(secondsToNextStamina(hero(5, -10, n), later(5))).toBe(0);
    }
  });

  it("a small maximum is never passed", () => {
    expect(currentStamina({ ...hero(5, -10, 0), maxStamina: 6 }, later(1_000_000))).toBe(6);
  });

  it("after a rest a tired hero walks on; the clock starts at the step from 11 to 10", () => {
    expect(step(hero(5, -10, 0), "e", later(30))).toMatchObject({ ok: true, stamina: 0 });
    expect(step(hero(5, -10, 11), "e", later(1_000_000))).toMatchObject({ ok: true, stamina: 10, staminaUpdatedAt: later(1_000_000) });
  });
});

describe("coordinates", () => {
  it("formats like 3N / 2W", () => {
    expect(formatCoords(-2, 3)).toBe("3N / 2W");
    expect(formatCoords(4, -7)).toBe("7S / 4E");
  });
});
