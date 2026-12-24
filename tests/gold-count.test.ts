import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const upsert = vi.fn();
const after = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after }));
vi.mock("@/server/db/client", () => ({ db: { goldDay: { upsert } } }));
const { countGold, sumMoves } = await import("@/server/game/gold-count");

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the day's gold count", () => {
  it("adds up one kind and source, leaves out nothing-moves", () => {
    expect(sumMoves([["passed", "parcels", 0], ["spent", "post", 5], ["spent", "post", 7], ["earned", "tournament", -3]])).toEqual([["spent", "post", 12]]);
  });
  it("writes only after the answer, one row per kind and source", async () => {
    countGold(["passed", "parcels", 100], ["spent", "post", 5]);
    expect(upsert).not.toHaveBeenCalled();
    await after.mock.calls[0][0]();
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.calls[0][0]).toMatchObject({ create: { kind: "passed", source: "parcels", gold: 100, times: 1 }, update: { gold: { increment: 100 } } });
  });
  it("does nothing at all when no gold moved", () => {
    countGold(["earned", "mines", 0]);
    expect(after).not.toHaveBeenCalled();
  });
  it("never breaks the action: no request around, or the database refuses", async () => {
    after.mockImplementationOnce(() => {
      throw new Error("outside a request");
    });
    expect(() => countGold(["spent", "inn", 5])).not.toThrow();
    upsert.mockRejectedValue(new Error("no such table"));
    countGold(["spent", "inn", 5]);
    await expect(after.mock.calls[1][0]()).resolves.toBeUndefined();
  });
  it("every file that changes a hero's or a clan's gold counts it", () => {
    const dir = new URL("../src/server/game/", import.meta.url);
    const missing = readdirSync(dir).filter((f) => {
      const text = readFileSync(new URL(f, dir), "utf8");
      return /\b(gold|bankGold|treasury): \{ (in|de)crement:/.test(text) && f !== "gold-count.ts" && !text.includes("countGold(");
    });
    expect(missing).toEqual([]);
  });
});
