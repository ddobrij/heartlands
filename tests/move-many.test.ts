import { describe, expect, it, vi } from "vitest";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";
import { makeTranslator } from "@/lib/i18n/translate";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ db: {} }));
const { moveLog, planMove, readWanted } = await import("@/server/game/move-many");

const item = (id: string, quantity: number) => ({ kind: "item" as const, id, quantity });

describe("ticked things: the list from the request", () => {
  it("takes items, gear and elixirs", () => {
    expect(readWanted([item("rune_stone", 3), { kind: "gear", id: "g1" }, { kind: "elixir", id: "e1", quantity: 2 }])).toEqual([
      item("rune_stone", 3),
      { kind: "gear", id: "g1", quantity: 1 },
      { kind: "elixir", id: "e1", quantity: 2 },
    ]);
  });
  it("refuses nonsense and a thing named twice", () => {
    for (const bad of [undefined, [], [null], [item("no_such_thing", 1)], [item("rune_stone", 0)], [item("rune_stone", -5)], [item("rune_stone", 1.5)], [item("rune_stone", 1), item("rune_stone", 1)]])
      expect(readWanted(bad)).toBeNull();
  });
});

describe("ticked things: what moves", () => {
  const every = () => true;
  it("fills the room in the order ticked; the rest stays, and nothing is lost or added", () => {
    const wanted = [item("rune_stone", 50), item("copper_ore", 80), item("arrow", 500)];
    const have = new Map([["item:rune_stone", 50], ["item:copper_ore", 80], ["item:arrow", 500]]);
    const r = planMove(wanted, have, 100, (w) => w.id !== "arrow");
    expect(r).toEqual({ moves: [item("rune_stone", 50), item("copper_ore", 50), item("arrow", 500)], left: [item("copper_ore", 30)], gone: false });
  });
  it("moves nothing when it is full, even over the limit", () => {
    expect(planMove([item("rune_stone", 5)], new Map([["item:rune_stone", 5]]), -30, every)).toEqual({ moves: [], left: [item("rune_stone", 5)], gone: false });
  });
  it("never moves more than there is", () => {
    expect(planMove([item("rune_stone", 5), item("copper_ore", 1)], new Map([["item:rune_stone", 2]]), Infinity, every)).toEqual({ moves: [item("rune_stone", 2)], left: [], gone: true });
  });
});

describe("ticked things: the answer", () => {
  it("is fully translated", () => {
    const base = { moved: 230, left: 30, movedText: null, leftText: "30 Copper Ore", gone: true };
    for (const dict of [RU, ES])
      for (const place of ["bank", "house1"])
        for (const toBag of [true, false])
          for (const line of moveLog(base, place, toBag)) expect(makeTranslator(dict)(line)?.replace(/[×\d]/g, ""), line).not.toMatch(/\b(You|the|things|Copper Ore|room for)\b/);
    expect(makeTranslator(RU)(moveLog({ ...base, movedText: "3 Tin Ore, 2 Copper Ore" }, "bank", true)[0])).toMatch(/^Вы забрали из хранилища: .*×3, .*×2\.$/);
  });
});
