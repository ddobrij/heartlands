import "server-only";
import { CITY } from "@/content/city";
import type { ItemKey } from "@/content/items";
import { guildDay } from "@/content/guild";
import { db } from "@/server/db/client";
import { addExperience } from "./character";
import { elixirPrice } from "./alchemy";
import { dealFrom, gearPawnPrice, pawnPrice, tradingUpChance } from "./city";
import { saveCharacter } from "./inventory";
import { serverRng } from "./rng";
import { noteTry } from "./trade-try";
import { Conflict } from "./view";

/** The letter that told a side about the sale: +1 Trading is added to it. */
type Letter = { id: string; text: string };

/** A finished sale from hero to hero: it counts when `price` reaches `from` (see tradeFrom). */
export type Deal = { sellerId: string; buyerId: string; price: number; from: number; sellerLetter?: Letter; buyerLetter?: Letter };

type Grown = { trading: number; xp: number; lines: string[] };
type Side = "seller" | "buyer";
type Goods = { item?: string | null; gear?: Parameters<typeof gearPawnPrice>[0] | null; elixir?: Parameters<typeof elixirPrice>[0] | null };

/** The lowest price at which these goods may raise Trading, for a seller with this skill. */
export function tradeFrom({ item, gear, elixir }: Goods, trading: number, quantity = 1) {
  const pawn = gear ? gearPawnPrice(gear, trading) : elixir ? elixirPrice(elixir, trading) : pawnPrice(item as ItemKey, trading);
  return dealFrom(pawn * quantity);
}

/** Counts the sale into the day of this pair. Returns which side may roll. */
async function claim({ sellerId, buyerId, price, from }: Deal): Promise<Record<Side, boolean>> {
  const none = { seller: false, buyer: false };
  if (price < from) return none;
  const ids = [sellerId, buyerId];
  const heroes = await db.character.findMany({ where: { id: { in: ids } }, select: { id: true, level: true } });
  if (heroes.length !== 2 || heroes.some((h) => h.level < CITY.dealMinLevel)) return none;
  const day = guildDay(new Date());
  const [heroA, heroB] = [...ids].sort();
  await db.tradeDay.createMany({ data: [{ day, heroA, heroB, deals: 0 }], skipDuplicates: true });
  await db.tradeDay.updateMany({ where: { day, heroA, heroB }, data: { deals: { increment: 1 } } });
  const fits = async (id: string) => {
    const sum = await db.tradeDay.aggregate({ where: { day, OR: [{ heroA: id }, { heroB: id }] }, _sum: { deals: true } });
    return (sum._sum.deals ?? 0) <= CITY.dealsPerDay;
  };
  return { seller: await fits(sellerId), buyer: await fits(buyerId) };
}

/** Rolls for +1 Trading, with the same chance as a sale at the pawnshop. */
async function grow(id: string, withId: string, side: Side): Promise<Grown | null> {
  const roll = serverRng.chance;
  for (let attempt = 0; attempt < 3; attempt++) {
    const c = await db.character.findUnique({ where: { id }, select: { id: true, version: true, trading: true, xp: true, level: true, statPoints: true } });
    if (!c || c.trading >= CITY.tradingMax) return null;
    // A lost race only repeats the save: the roll was already won.
    if (attempt === 0) {
      const won = roll(tradingUpChance(c.trading));
      noteTry({ heroId: id, withId, side, skill: c.trading, won });
      if (!won) return null;
    }
    const trading = c.trading + 1;
    const xp = trading * CITY.tradingXpPerPoint;
    const p = addExperience(c, xp);
    try {
      await db.$transaction((tx) => saveCharacter(tx, c, { trading, xp: p.xp, level: p.level, statPoints: p.statPoints }));
    } catch (err) {
      if (err instanceof Conflict) continue;
      throw err;
    }
    const lines = [`Trading grows to ${trading}! +${xp} experience.`, ...(p.levelsGained > 0 ? [`Level up! You are now level ${p.level}.`] : [])];
    return { trading, xp, lines };
  }
  return null;
}

/** Adds +1 Trading to the letter about the sale. If the hero has already deleted that letter, a short one comes instead. */
async function tell(id: string, { trading, xp, lines }: Grown, letter?: Letter) {
  if (letter) {
    const text = `${letter.text}\nYour Trading skill: +1, now ${trading}. +${xp} experience.`;
    const added = await db.message.updateMany({ where: { id: letter.id }, data: { text } });
    if (added.count > 0) return;
  }
  await db.message.create({ data: { fromId: id, toId: id, text: `Your deal went well. ${lines[0]}` } });
}

/**
 * Trading grows for both sides of a deal. Call it after the deal is saved: the goods and the gold have already
 * changed hands, and if anything fails here only the growth is lost. The seller reads of it in the
 * letter about the sale. The buyer's lines are returned to be shown with the purchase; at the auction the buyer's
 * letter tells it too.
 */
export async function growFromDeal(deal: Deal, buyerIsHere: boolean): Promise<string[]> {
  try {
    const may = await claim(deal);
    if (may.seller) {
      const grown = await grow(deal.sellerId, deal.buyerId, "seller");
      if (grown) await tell(deal.sellerId, grown, deal.sellerLetter);
    }
    if (!may.buyer) return [];
    const grown = await grow(deal.buyerId, deal.sellerId, "buyer");
    if (!grown) return [];
    if (deal.buyerLetter || !buyerIsHere) await tell(deal.buyerId, grown, deal.buyerLetter);
    return buyerIsHere ? grown.lines : [];
  } catch (err) {
    console.error("trading growth", deal.sellerId, deal.buyerId, err);
    return [];
  }
}
