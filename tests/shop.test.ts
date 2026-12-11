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
