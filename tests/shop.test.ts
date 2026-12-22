import { describe, expect, it } from "vitest";
import { ITEMS, type ItemDef } from "@/content/items";
import { SHOP_GOODS } from "@/content/shop";
import { BUILDINGS } from "@/content/world";
import { pawnPrice } from "@/server/game/city";
import { boughtToday, goodPrice } from "@/server/game/shop-rules";

describe("herb shop", () => {
  it("buying and selling back never makes gold", () => {
    for (const g of SHOP_GOODS) {
      expect(goodPrice(g)).toBeGreaterThan(0);
      if (g.kind === "item") {
        expect(ITEMS[g.item]).toBeDefined();
        expect(goodPrice(g)).toBeGreaterThan(pawnPrice(g.item, 100));
      }
    }
  });

  it("nine elixirs, ten of each a day: life, mana and stamina at 30 and 120 gold and one in between", () => {
    const elixirs = SHOP_GOODS.filter((g) => g.kind === "elixir");
    expect(elixirs).toHaveLength(9);
    expect(elixirs.every((g) => g.perDay === 10)).toBe(true);
    for (const part of ["life", "mana", "stamina"] as const) {
      const prices = elixirs.filter((g) => g.stats[part]).map(goodPrice);
      expect([prices[0], prices[2]]).toEqual([30, 120]);
    }
    expect(new Set(SHOP_GOODS.map((g) => g.key)).size).toBe(SHOP_GOODS.length);
  });

  it("only the weakest poison is sold", () => {
    const poisons = SHOP_GOODS.filter((g) => g.kind === "item" && (ITEMS[g.item] as ItemDef).herb?.kind === "poison");
    expect(poisons.map((g) => g.key)).toEqual(["hemlock"]);
  });

  it("counts reset every day", () => {
    expect(boughtToday({ day: "2026-12-10", n: { yarrow: 3 } }, "2026-12-10")).toEqual({ yarrow: 3 });
    expect(boughtToday({ day: "2026-12-09", n: { yarrow: 3 } }, "2026-12-10")).toEqual({});
    expect(boughtToday(null, "2026-12-10")).toEqual({});
  });

  it("the stall has its own spot in town", () => {
    const spots = Object.values(BUILDINGS).map((b) => `${b.x},${b.y}`);
    expect(new Set(spots).size).toBe(spots.length);
  });
});
