import { beforeEach, describe, expect, it, vi } from "vitest";
import { CITY } from "@/content/city";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";
import { makeTranslator } from "@/lib/i18n/translate";

type Hero = { id: string; version: number; trading: number; xp: number; level: number; statPoints: number };
let heroes: Record<string, Hero>;
let days: { day: string; heroA: string; heroB: string }[];
let letters: { toId: string; text: string }[];
let conflicts = 0;
const chance = vi.fn();

const tx = {
  character: {
    updateMany: async ({ where, data }: { where: { id: string; version: number }; data: Partial<Hero> }) => {
      const h = heroes[where.id];
      if (conflicts > 0) {
        conflicts--;
        h.version++;
      }
      if (h.version !== where.version) return { count: 0 };
      Object.assign(h, data, { version: h.version + 1 });
      return { count: 1 };
    },
  },
};
vi.mock("server-only", () => ({}));
vi.mock("@/server/game/view", () => ({ Conflict: class Conflict extends Error {} }));
vi.mock("@/server/game/rng", () => ({ serverRng: { chance } }));
vi.mock("@/server/db/client", () => ({
  db: {
    $transaction: (work: (t: typeof tx) => unknown) => work(tx),
    character: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) => where.id.in.flatMap((id) => (heroes[id] ? [heroes[id]] : [])),
      findUnique: async ({ where }: { where: { id: string } }) => ({ ...heroes[where.id] }),
    },
    tradeDay: {
      createMany: async ({ data: [d] }: { data: typeof days }) => {
        if (days.some((x) => x.day === d.day && x.heroA === d.heroA && x.heroB === d.heroB)) return { count: 0 };
        days.push(d);
        return { count: 1 };
      },
      count: async ({ where }: { where: { day: string; OR: [{ heroA: string }, unknown] } }) =>
        days.filter((d) => d.day === where.day && [d.heroA, d.heroB].includes(where.OR[0].heroA)).length,
    },
    message: { create: async ({ data }: { data: (typeof letters)[number] }) => letters.push(data) },
  },
}));
const { growFromDeal } = await import("@/server/game/trading");
const { dealCounts, dealUpChance, tradingUpChance } = await import("@/server/game/city");

const hero = (id: string, level = 50, trading = 30): Hero => ({ id, version: 1, trading, xp: 2_000_000, level, statPoints: 0 });
const deal = (sellerId: string, buyerId: string, worth = 200, price = 300) => ({ sellerId, buyerId, worth, price });

beforeEach(() => {
  heroes = Object.fromEntries(["a", "b"].map((id) => [id, hero(id)]));
  heroes.low = hero("low", CITY.dealMinLevel - 1);
  days = [];
  letters = [];
  conflicts = 0;
  chance.mockReset().mockReturnValue(true);
});

describe("Trading from deals between heroes", () => {
  it("the seller's chance is twice the buyer's, both far above the pawnshop's", () => {
    expect(dealUpChance(10, "seller")).toBe(50);
    expect(dealUpChance(10, "buyer")).toBe(25);
    expect(dealUpChance(100, "buyer")).toBeGreaterThan(10 * tradingUpChance(100));
    expect(dealUpChance(1, "seller")).toBe(100);
    expect(dealUpChance(CITY.tradingMax, "seller")).toBe(0);
  });
  it("trifles and goods below the pawnbroker's price do not count", () => {
    expect(dealCounts(99, 5000)).toBe(false);
    expect(dealCounts(200, 199)).toBe(false);
    expect(dealCounts(100, 100)).toBe(true);
  });
  it("both sides grow; the seller is told by letter, the buyer at once", async () => {
    expect((await growFromDeal(deal("a", "b"), true))[0]).toBe("Trading grows to 31! +3100 experience.");
    expect([heroes.a.trading, heroes.b.trading]).toEqual([31, 31]);
    expect(letters.map((l) => l.toId)).toEqual(["a"]);
  });
  it("the winner of an auction that ran out gets a letter", async () => {
    expect(await growFromDeal(deal("a", "b"), false)).toEqual([]);
    expect(letters.map((l) => l.toId)).toEqual(["a", "b"]);
  });
  it("one deal a day with the same hero, whoever sells", async () => {
    await growFromDeal(deal("a", "b"), true);
    await growFromDeal(deal("b", "a"), true);
    expect([heroes.a.trading, heroes.b.trading]).toEqual([31, 31]);
  });
  it("at most twenty deals a day for one hero; the other side still grows", async () => {
    expect(CITY.dealsPerDay).toBe(20);
    const others = Array.from({ length: CITY.dealsPerDay + 1 }, (_, i) => `other${i}`);
    for (const id of others) heroes[id] = hero(id);
    for (const id of others) await growFromDeal(deal("a", id), true);
    expect(heroes.a.trading).toBe(30 + CITY.dealsPerDay);
    expect(heroes[others[others.length - 1]].trading).toBe(31);
  });
  it("a low hero on either side gives nothing", async () => {
    await growFromDeal(deal("a", "low"), true);
    expect([heroes.a.trading, heroes.low.trading, days.length]).toEqual([30, 30, 0]);
  });
  it("a won roll survives a lost race and is rolled only once", async () => {
    conflicts = 1;
    await growFromDeal(deal("a", "b"), true);
    expect(heroes.a.trading).toBe(31);
    expect(chance).toHaveBeenCalledTimes(2);
  });
  it("texts are translated", () => {
    for (const dict of [RU, ES]) {
      const tr = makeTranslator(dict);
      expect(tr("Your deal went well. Trading grows to 31! +3100 experience.")).not.toMatch(/deal|Trading|experience/);
      expect(tr("Show more (12)")).not.toContain("Show");
      expect(
        tr(
          `Which deals between heroes count: both are level ${CITY.dealMinLevel} or higher, the goods are worth at least ${CITY.dealMinWorth} gold at the Pawnshop without the Trading bonus and are not sold for less. One deal a day with the same hero, at most ${CITY.dealsPerDay} a day in all (new at midnight UTC).`,
        ),
      ).toMatch(/(не больше|como máximo) 20 /);
    }
  });
});
