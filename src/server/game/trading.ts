import "server-only";
import { CITY } from "@/content/city";
import { guildDay } from "@/content/guild";
import { db } from "@/server/db/client";
import { addExperience } from "./character";
import { dealCounts, dealUpChance } from "./city";
import { saveCharacter } from "./inventory";
import { serverRng } from "./rng";
import { Conflict } from "./view";

/** A finished sale from hero to hero. */
export type Deal = {
  sellerId: string;
  buyerId: string;
  /** What the pawnbroker gives for all of it without the Trading bonus. */
  worth: number;
  price: number;
};

/** Marks the deal in the day's list. Returns who may still grow from it: nobody when this pair has dealt today. */
async function claim({ sellerId, buyerId, worth, price }: Deal) {
  if (!dealCounts(worth, price)) return [];
  const ids = [sellerId, buyerId];
  const heroes = await db.character.findMany({ where: { id: { in: ids } }, select: { id: true, level: true } });
  if (heroes.length !== 2 || heroes.some((h) => h.level < CITY.dealMinLevel)) return [];
  const day = guildDay(new Date());
  const [heroA, heroB] = [...ids].sort();
  const mine = await db.tradeDay.createMany({ data: [{ day, heroA, heroB }], skipDuplicates: true });
  if (mine.count !== 1) return [];
  const free: string[] = [];
  for (const id of ids) {
    const deals = await db.tradeDay.count({ where: { day, OR: [{ heroA: id }, { heroB: id }] } });
    if (deals <= CITY.dealsPerDay) free.push(id);
  }
  return free;
}

/** Rolls for +1 Trading like at the pawnshop, with the chance of this side of the deal. */
async function grow(id: string, side: "seller" | "buyer"): Promise<string[]> {
  const roll = serverRng.chance;
  for (let attempt = 0; attempt < 3; attempt++) {
    const c = await db.character.findUnique({ where: { id }, select: { id: true, version: true, trading: true, xp: true, level: true, statPoints: true } });
    // A lost race only repeats the save: the roll was already won.
    if (!c || (attempt === 0 ? !roll(dealUpChance(c.trading, side)) : c.trading >= CITY.tradingMax)) return [];
    const trading = c.trading + 1;
    const xp = trading * CITY.tradingXpPerPoint;
    const p = addExperience(c, xp);
    try {
      await db.$transaction((tx) => saveCharacter(tx, c, { trading, xp: p.xp, level: p.level, statPoints: p.statPoints }));
    } catch (err) {
      if (err instanceof Conflict) continue;
      throw err;
    }
    return [`Trading grows to ${trading}! +${xp} experience.`, ...(p.levelsGained > 0 ? [`Level up! You are now level ${p.level}.`] : [])];
  }
  return [];
}

const letter = (id: string, lines: string[]) =>
  db.message.create({ data: { fromId: id, toId: id, text: `Your deal went well. ${lines[0]}` } });

/**
 * Trading grows for both sides of a deal. Call it after the deal is saved: the goods and the gold have already
 * changed hands, and if anything fails here only the growth is lost. The seller is told by letter; the buyer's
 * lines are returned, or go by letter too when the buyer is not there (an auction that ran out).
 */
export async function growFromDeal(deal: Deal, buyerIsHere: boolean): Promise<string[]> {
  try {
    const free = await claim(deal);
    if (free.includes(deal.sellerId)) {
      const lines = await grow(deal.sellerId, "seller");
      if (lines.length) await letter(deal.sellerId, lines);
    }
    if (!free.includes(deal.buyerId)) return [];
    const lines = await grow(deal.buyerId, "buyer");
    if (lines.length && !buyerIsHere) await letter(deal.buyerId, lines);
    return buyerIsHere ? lines : [];
  } catch (err) {
    console.error("trading growth", deal.sellerId, deal.buyerId, err);
    return [];
  }
}
