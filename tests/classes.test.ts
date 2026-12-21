import { describe, expect, it } from "vitest";
import { CLASSES, MASTERIES, UNBINDER, classBonus, classTitle, classTrainerAt, withClass, type ClassKey, type MasteryKey } from "@/content/classes";
import { PLACES, CITY_DEFS } from "@/content/world";
import { LANDMARKS } from "@/content/ahead";
import { TRADERS, TRADER_GROUPS } from "@/content/quests";
import { worldTile } from "@/server/game/world";

describe("classes", () => {
  it("six classes with two masteries each, twelve in all", () => {
    expect(Object.keys(CLASSES)).toHaveLength(6);
    expect(Object.keys(MASTERIES)).toHaveLength(12);
    for (const k of Object.keys(CLASSES) as ClassKey[]) for (const m of CLASSES[k].masteries) expect(MASTERIES[m].from).toBe(k);
  });

  it("every trainer stands on his own free tile", () => {
    const all = [UNBINDER, ...Object.values(CLASSES).map((c) => c.trainer), ...Object.values(MASTERIES).map((m) => m.trainer)];
    const taken = new Set([
      ...PLACES.map((p) => `${p.x},${p.y}`),
      ...Object.values(CITY_DEFS).map((c) => `${c.x},${c.y}`),
      ...LANDMARKS.map((l) => `${l.x},${l.y}`),
      ...TRADERS.map((t) => `${t.x},${t.y}`),
      ...Object.values(TRADER_GROUPS).map((g) => `${g.master.x},${g.master.y}`),
    ]);
    const seen = new Set<string>();
    for (const t of all) {
      const k = `${t.x},${t.y}`;
      expect(taken.has(k)).toBe(false);
      expect(seen.has(k)).toBe(false);
      seen.add(k);
      expect(Math.abs(t.x) <= 300 && Math.abs(t.y) <= 300).toBe(true);
      expect(classTrainerAt(t.x, t.y)).not.toBeNull();
      expect(worldTile(t.x, t.y).title).toBe(t.name);
    }
  });

  it("mastery bonus replaces the class bonus", () => {
    expect(classBonus(null, null)).toEqual({ attack: 0, defense: 0, magic: 0 });
    expect(classBonus("sworn_blade", null).attack).toBe(20);
    expect(classBonus("sworn_blade", "nightblade" as MasteryKey).attack).toBe(40);
    expect(classTitle(null, null)).toBe("Commoner");
    expect(classTitle("grovekeeper", "pathfinder")).toBe("Pathfinder");
  });
});

describe("Maelis's free stat reset", () => {
  it("lasts one day", async () => {
    const { CLASS_RULES, freeRespecOn } = await import("@/content/classes");
    expect(freeRespecOn(Date.parse("2026-12-21T13:00:00Z"))).toBe(true);
    expect(freeRespecOn(Date.parse("2026-12-23T14:59:00Z"))).toBe(true);
    expect(freeRespecOn(CLASS_RULES.freeRespecUntil)).toBe(false);
  });
});

describe("class percent", () => {
  it("works on attack and defense only, not on strength and agility", () => {
    const f = withClass({ strength: 100, attack: 200, agility: 100, defense: 200 }, classBonus("wildborn", null));
    expect(f).toEqual({ strength: 100, attack: 240, agility: 100, defense: 160 });
  });
});
