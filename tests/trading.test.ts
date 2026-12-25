import { beforeEach, describe, expect, it, vi } from "vitest";
import { CITY } from "@/content/city";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";
import { makeTranslator } from "@/lib/i18n/translate";

type Hero = { id: string; version: number; trading: number; xp: number; level: number; statPoints: number };
let heroes: Record<string, Hero>;
type Day = { day: string; heroA: string; heroB: string; deals: number };
let days: Day[];
let letters: { id?: string; toId: string; text: string }[];
let conflicts = 0;
const chance = vi.fn();
const noted = vi.fn();
const same = (a: Omit<Day, "deals">, b: Omit<Day, "deals">) => a.day === b.day && a.heroA === b.heroA && a.heroB === b.heroB;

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
vi.mock("next/server", () => ({ after: (work: () => unknown) => work() }));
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
      createMany: async ({ data: [d] }: { data: Day[] }) => {
        if (!days.some((x) => same(x, d))) days.push({ ...d });
      },
      updateMany: async ({ where }: { where: Omit<Day, "deals"> }) => {
        const row = days.find((x) => same(x, where));
        if (row) row.deals++;
        return { count: row ? 1 : 0 };
      },
      aggregate: async ({ where }: { where: { day: string; OR: [{ heroA: string }, unknown] } }) => ({
        _sum: { deals: days.filter((d) => d.day === where.day && [d.heroA, d.heroB].includes(where.OR[0].heroA)).reduce((a, d) => a + d.deals, 0) },
      }),
    },
    tradeTry: { create: noted },
    message: {
      create: async ({ data }: { data: (typeof letters)[number] }) => letters.push(data),
      updateMany: async ({ where, data }: { where: { id: string }; data: { text: string } }) => {
        const mine = letters.filter((l) => l.id === where.id);
        for (const l of mine) Object.assign(l, data);
        return { count: mine.length };
      },
    },
  },
}));
const { growFromDeal, tradeFrom } = await import("@/server/game/trading");
const { dealFrom, pawnPrice, tradingUpChance } = await import("@/server/game/city");

const hero = (id: string, level = 50, trading = 30): Hero => ({ id, version: 1, trading, xp: 2_000_000, level, statPoints: 0 });
const deal = (sellerId: string, buyerId: string, price = 300, from = 300) => ({ sellerId, buyerId, price, from });

beforeEach(() => {
  heroes = Object.fromEntries(["a", "b"].map((id) => [id, hero(id)]));
  heroes.low = hero("low", CITY.dealMinLevel - 1);
  days = [];
  letters = [];
  conflicts = 0;
  noted.mockReset();
  chance.mockReset().mockReturnValue(true);
});

describe("Trading from deals between heroes", () => {
  it("the same chance as a sale at the pawnshop, for both sides", async () => {
    await growFromDeal(deal("a", "b"), true);
    expect(chance.mock.calls).toEqual([[tradingUpChance(30)], [tradingUpChance(30)]]);
  });
  it("counts from 10% above what the pawnbroker would pay this seller, rounded up", () => {
    expect(dealFrom(100)).toBe(110);
    expect(dealFrom(13)).toBe(15);
    expect(tradeFrom({ item: "champions_horn" }, 30)).toBe(2860);
    expect(tradeFrom({ item: "iron_ore" }, 30, 10)).toBe(143);
    for (let t = 0; t <= CITY.tradingMax; t++) expect(tradeFrom({ item: "rune_a" }, t)).toBeGreaterThan(pawnPrice("rune_a", t));
  });
  it("a cheaper sale gives nothing and does not use up the day", async () => {
    await growFromDeal(deal("a", "b", 299), true);
    expect(heroes.a.trading).toBe(30);
    await growFromDeal(deal("a", "b", 300), true);
    expect(heroes.a.trading).toBe(31);
  });
  it("both sides grow; the seller is told by letter, the buyer at once", async () => {
    expect((await growFromDeal(deal("a", "b"), true))[0]).toBe("Trading grows to 31! +3100 experience.");
    expect([heroes.a.trading, heroes.b.trading]).toEqual([31, 31]);
    expect(letters.map((l) => l.toId)).toEqual(["a"]);
  });
  it("+1 is written into the letters about the sale; without +1 they stay as they were", async () => {
    const sale = { id: "s", toId: "a", text: "Auction won: Rune sold for 300 gold. The gold is in your bank account." };
    const prize = { id: "p", toId: "b", text: "You won the auction: Rune for 300 gold. It is in your bag." };
    letters = [{ ...sale }, { ...prize }];
    const full = { ...deal("a", "b"), sellerLetter: sale, buyerLetter: prize };
    chance.mockReturnValue(false);
    await growFromDeal(full, false);
    expect(letters).toEqual([sale, prize]);
    chance.mockReturnValue(true);
    await growFromDeal(full, false);
    const more = "\nYour Trading skill: +1, now 31. +3100 experience.";
    expect(letters).toEqual([{ ...sale, text: sale.text + more }, { ...prize, text: prize.text + more }]);
  });
  it("if the letter about the sale is already deleted, a short one comes instead", async () => {
    await growFromDeal({ ...deal("a", "b"), sellerLetter: { id: "gone", text: "Bought at the market." } }, true);
    expect(letters).toEqual([{ fromId: "a", toId: "a", text: "Your deal went well. Trading grows to 31! +3100 experience." }]);
  });
  it("the winner of an auction that ran out gets a letter", async () => {
    expect(await growFromDeal(deal("a", "b"), false)).toEqual([]);
    expect(letters.map((l) => l.toId)).toEqual(["a", "b"]);
  });
  it("sales with the same hero all count, up to twenty a day, whoever sells", async () => {
    for (let i = 0; i < CITY.dealsPerDay + 5; i++) await growFromDeal(i % 2 ? deal("a", "b") : deal("b", "a"), true);
    expect([heroes.a.trading, heroes.b.trading]).toEqual([50, 50]);
  });
  it("at most twenty counted sales a day for one hero; the other side still grows", async () => {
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
  it("notes every try, won or lost; a note that fails takes nothing away", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    chance.mockReturnValueOnce(false);
    noted.mockRejectedValueOnce(new Error("no table"));
    await growFromDeal(deal("a", "b"), true);
    expect(noted.mock.calls.map(([n]) => n.data)).toEqual([
      { heroId: "a", withId: "b", side: "seller", skill: 30, won: false },
      { heroId: "b", withId: "a", side: "buyer", skill: 30, won: true },
    ]);
    expect(heroes.b.trading).toBe(31);
  });
  it("texts are translated", () => {
    for (const dict of [RU, ES]) {
      const tr = makeTranslator(dict);
      expect(tr("Your deal went well. Trading grows to 31! +3100 experience.")).not.toMatch(/deal|Trading|experience/);
      const more = "\nYour Trading skill: +1, now 31. +3100 experience.";
      for (const text of [
        "Bought at the market: 10 Tin Ore for 300 gold. The gold is in your bank account.",
        "Auction won: 10 Tin Ore sold for 300 gold. The gold is in your bank account.",
        "You won the auction: 10 Tin Ore for 300 gold. It is in your bag.",
      ]) {
        const [sale, plus] = tr(text + more)!.split("\n");
        expect(sale).toBe(tr(text));
        expect(plus).toMatch(/\+1, (теперь|ahora) 31\. \+3100 /);
      }
      expect(tr("Show more (12)")).not.toContain("Show");
      expect(tr("Trading may grow from")).not.toContain("Trading");
      expect(
        tr(
          `A sale to a hero counts when the price is at least ${CITY.dealOverPawn}% above what the Pawnshop would pay the seller; the stall shows that price. Both heroes must be level ${CITY.dealMinLevel} or higher. In a day at most ${CITY.dealsPerDay} sales and purchases together count (new at midnight UTC).`,
        ),
      ).toMatch(/(не больше|como máximo) 20 /);
    }
  });
});
