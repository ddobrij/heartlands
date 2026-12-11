import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { TRADERS, TRADER_GROUPS, traderAt } from "@/content/quests";
import { PLACES, CITY_DEFS } from "@/content/world";
import { worldTile } from "@/server/game/world";

describe("merchant quests", () => {
  it("every trader wants a real item and stands on a free tile", () => {
    const spots = new Set<string>();
    for (const t of TRADERS) {
      expect(ITEMS[t.wants]).toBeDefined();
      expect(spots.has(`${t.x},${t.y}`)).toBe(false);
      spots.add(`${t.x},${t.y}`);
      expect(PLACES.some((p) => p.x === t.x && p.y === t.y)).toBe(false);
      expect(Object.values(CITY_DEFS).some((c) => c.x === t.x && c.y === t.y)).toBe(false);
      expect(worldTile(t.x, t.y).title).toBe(t.name);
      expect(worldTile(t.x, t.y).safe).toBe(true);
    }
    for (const g of Object.values(TRADER_GROUPS)) expect(ITEMS[g.item]).toBeDefined();
  });

  it("five traders per ring and a trademaster", () => {
    for (const k of Object.keys(TRADER_GROUPS) as (keyof typeof TRADER_GROUPS)[]) {
      expect(TRADERS.filter((t) => t.group === k)).toHaveLength(5);
      const m = TRADER_GROUPS[k].master;
      expect(traderAt(m.x, m.y)).toEqual({ kind: "master", group: k });
    }
    expect(traderAt(0, 1)).toBeNull();
  });
});
