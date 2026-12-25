import "server-only";
import { CITY } from "@/content/city";
import { ITEMS, type ItemKey } from "@/content/items";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { storedGearView } from "./character-view";
import { positiveInt } from "./city";
import { NotEnough, giveItems, saveCharacter, takeItems, type Tx, BagFull } from "./inventory";
import { loadAction } from "./load";
import { growFromDeal, tradeFrom, type Deal } from "./trading";
import { Conflict, loadView } from "./view";
import { atBuilding, buildingName, cityOf } from "./world";

class Refuse extends Error {}

type Lot = NonNullable<Awaited<ReturnType<typeof db.auctionLot.findFirst>>>;

/** The smallest next bid. */
export function minBid(lot: { startPrice: number; bid: number | null }) {
  if (lot.bid === null) return lot.startPrice;
  return lot.bid + Math.max(1, Math.ceil((lot.bid * CITY.auctionRaisePercent) / 100));
}

export function auctionFee(start: number) {
  return Math.max(1, Math.floor((start * CITY.auctionFeePercent) / 100));
}

const lotName = async (tx: Tx, lot: Lot) => {
  if (lot.gearId) return (await tx.gear.findUnique({ where: { id: lot.gearId } }))?.name ?? "gear";
  return `${lot.quantity} ${ITEMS[lot.item as ItemKey]?.name ?? lot.item}`;
};

/** The price from which this lot may raise Trading: set when it was opened, worked out for older ones. */
const lotTradeFrom = async (tx: Tx, lot: Lot) => {
  if (lot.tradeFrom !== null) return lot.tradeFrom;
  const seller = await tx.character.findUniqueOrThrow({ where: { id: lot.sellerId }, select: { trading: true } });
  const gear = lot.gearId ? await tx.gear.findUnique({ where: { id: lot.gearId } }) : null;
  return tradeFrom({ item: lot.item, gear }, seller.trading, lot.quantity);
};

/** Hands the goods to the winner (or back to the seller) and the gold to the seller. Returns the deal if it was sold. */
async function finish(tx: Tx, lot: Lot, winner: string | null, price: number | null): Promise<Deal | null> {
  const gone = await tx.auctionLot.deleteMany({ where: { id: lot.id, bid: lot.bid } });
  if (gone.count !== 1) throw new Conflict();
  const name = await lotName(tx, lot);
  const to = winner ?? lot.sellerId;
  if (lot.gearId) await tx.gear.update({ where: { id: lot.gearId }, data: { ownerId: to, listed: false, equipped: false } });
  else await giveItems(tx, to, { [lot.item as ItemKey]: lot.quantity }, true);
  if (winner && price !== null) {
    await tx.character.update({ where: { id: lot.sellerId }, data: { bankGold: { increment: price } } });
    const sellerLetter = await tx.message.create({ data: { fromId: winner, toId: lot.sellerId, text: `Auction won: ${name} sold for ${price} gold. The gold is in your bank account.` } });
    const buyerLetter = await tx.message.create({ data: { fromId: lot.sellerId, toId: winner, text: `You won the auction: ${name} for ${price} gold. It is in your bag.` } });
    countGold(["passed", "auction", price]);
    return { sellerId: lot.sellerId, buyerId: winner, price, from: await lotTradeFrom(tx, lot), sellerLetter, buyerLetter };
  } else {
    await tx.message.create({ data: { fromId: lot.sellerId, toId: lot.sellerId, text: `Your auction ended with no bids: ${name} is back in your bag.` } });
    return null;
  }
}

/** Ends every auction whose time is up. Called before showing or changing auctions. */
export async function settleAuctions(now = new Date()) {
  const due = await db.auctionLot.findMany({ where: { endsAt: { lte: now } }, take: 50 });
  for (const lot of due) {
    try {
      const deal = await db.$transaction((tx) => finish(tx, lot, lot.bidderId, lot.bid));
      if (deal) await growFromDeal(deal, false);
    } catch (err) {
      // Someone else settled it first, or a hero was deleted: skip, never break the page.
      if (!(err instanceof Conflict)) console.error("auction settle", lot.id, err);
    }
  }
}

/** GET /api/auction — all running auctions. */
export async function getAuctions() {
  const player = await getCurrentPlayer();
  const me = player && (await db.character.findUnique({ where: { playerId: player.id } }));
  if (!me) return jsonError("not logged in", 401);
  await settleAuctions();
  const lots = await db.auctionLot.findMany({ orderBy: { endsAt: "asc" }, take: 200, include: { seller: { select: { name: true } } } });
  const gearIds = lots.map((l) => l.gearId).filter((id): id is string => !!id);
  const gear = gearIds.length ? await db.gear.findMany({ where: { id: { in: gearIds } } }) : [];
  return Response.json({
    lots: lots.map((l) => {
      const g = gear.find((p) => p.id === l.gearId);
      return {
        id: l.id,
        seller: l.seller.name,
        mine: l.sellerId === me.id,
        leading: l.bidderId === me.id,
        name: g ? g.name : ITEMS[l.item as ItemKey]?.name ?? l.item,
        quantity: l.quantity,
        startPrice: l.startPrice,
        buyout: l.buyout,
        bid: l.bid,
        minBid: minBid(l),
        endsAt: l.endsAt.toISOString(),
        item: l.item,
        gear: g ? storedGearView(g) : null,
      };
    }),
  });
}

/**
 * POST /api/auction —
 *  { action: "open", item, quantity, start, buyout?, hours } or { action: "open", gearId, start, buyout?, hours };
 *  { action: "bid", lotId, amount }; { action: "buyout", lotId }; { action: "cancel", lotId }.
 */
export async function auction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "market")) return jsonError(`Go to ${buildingName("market", cityOf(character))} first.`, 400);
  await settleAuctions();

  let sold: Deal | null = null;
  const run = async (work: (tx: Tx) => Promise<string>) => {
    try {
      const line = await db.$transaction(work);
      const grown = sold ? await growFromDeal(sold, true) : [];
      return Response.json({ character: await loadView(character.id), log: [line, ...grown] });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Someone was faster — look again.", 409);
      if (err instanceof BagFull) return jsonError(err.text, 400);
      if (err instanceof NotEnough) return jsonError(`Not enough ${err.message}.`, 400);
      if (err instanceof Refuse) return jsonError(err.message, 400);
      throw err;
    }
  };

  if (body.action === "open") {
    const start = positiveInt(body.start, CITY.maxPrice);
    if (!start) return jsonError(`Start price: a whole number from 1 to ${CITY.maxPrice}.`, 400);
    let buyout: number | null = null;
    if (body.buyout !== undefined && body.buyout !== null && body.buyout !== 0 && body.buyout !== "") {
      buyout = positiveInt(body.buyout, CITY.maxPrice);
      if (!buyout || buyout <= start) return jsonError("The buyout price must be higher than the start price.", 400);
    }
    const hours = Number(body.hours);
    if (!(CITY.auctionHours as readonly number[]).includes(hours)) return jsonError(`Choose ${CITY.auctionHours.join(", ")} hours.`, 400);
    const mine = await db.auctionLot.count({ where: { sellerId: character.id } });
    if (mine >= CITY.auctionLotsPerSeller) return jsonError(`At most ${CITY.auctionLotsPerSeller} auctions at once.`, 400);
    const fee = auctionFee(start);
    if (character.gold < fee) return jsonError(`The fee is ${fee} gold. You have ${character.gold}.`, 400);
    const endsAt = new Date(Date.now() + hours * 3600_000);

    if (typeof body.gearId === "string") {
      const piece = character.gear.find((g) => g.id === body.gearId);
      if (!piece) return jsonError("You do not have that.", 404);
      if (piece.equipped) return jsonError("Take it off first.", 400);
      if (piece.listed) return jsonError("It is already on sale.", 400);
      return run(async (tx) => {
        await saveCharacter(tx, character, { gold: { decrement: fee } });
        const marked = await tx.gear.updateMany({ where: { id: piece.id, ownerId: character.id, equipped: false, listed: false }, data: { listed: true } });
        if (marked.count !== 1) throw new Conflict();
        await tx.auctionLot.create({ data: { sellerId: character.id, gearId: piece.id, quantity: 1, startPrice: start, buyout, endsAt, tradeFrom: tradeFrom({ gear: piece }, character.trading) } });
        countGold(["spent", "auction_fee", fee]);
        return `The auction for ${piece.name} is open for ${hours} h (fee ${fee} gold).`;
      });
    }
    const quantity = positiveInt(body.quantity);
    if (typeof body.item !== "string" || !Object.hasOwn(ITEMS, body.item) || !quantity) return jsonError("What and how many?", 400);
    const item = body.item as ItemKey;
    return run(async (tx) => {
      await saveCharacter(tx, character, { gold: { decrement: fee } });
      await takeItems(tx, character.id, { [item]: quantity });
      await tx.auctionLot.create({ data: { sellerId: character.id, item, quantity, startPrice: start, buyout, endsAt, tradeFrom: tradeFrom({ item }, character.trading, quantity) } });
      countGold(["spent", "auction_fee", fee]);
      return `The auction for ${quantity} ${ITEMS[item].name} is open for ${hours} h (fee ${fee} gold).`;
    });
  }

  if (typeof body.lotId !== "string") return jsonError("Which auction?", 400);
  const lot = await db.auctionLot.findUnique({ where: { id: body.lotId } });
  if (!lot) return jsonError("That auction is over.", 404);

  if (body.action === "cancel") {
    if (lot.sellerId !== character.id) return jsonError("It is not your auction.", 400);
    if (lot.bid !== null) return jsonError("Someone has bid already. It runs to the end.", 400);
    return run(async (tx) => {
      await finish(tx, lot, null, null);
      return "You close the auction and take your goods back.";
    });
  }

  if (lot.sellerId === character.id) return jsonError("You cannot bid on your own auction.", 400);

  // Bid or buyout: take the gold now, give the last bidder theirs back.
  const buying = body.action === "buyout";
  if (!buying && body.action !== "bid") return jsonError("Unknown action.", 400);
  if (buying && lot.buyout === null) return jsonError("This auction has no buyout price.", 400);
  let amount = buying ? lot.buyout! : positiveInt(body.amount, CITY.maxPrice);
  if (!amount) return jsonError("How much?", 400);
  if (!buying && lot.buyout !== null && amount >= lot.buyout) amount = lot.buyout;
  const wins = lot.buyout !== null && amount >= lot.buyout;
  if (!wins && amount < minBid(lot)) return jsonError(`Bid at least ${minBid(lot)} gold.`, 400);
  // If you are already leading, you only pay the difference.
  const pay = lot.bidderId === character.id ? amount - (lot.bid ?? 0) : amount;
  if (character.gold < pay) return jsonError(`You need ${pay} gold. You have ${character.gold}.`, 400);

  return run(async (tx) => {
    await saveCharacter(tx, character, { gold: { decrement: pay } });
    const moved = await tx.auctionLot.updateMany({ where: { id: lot.id, bid: lot.bid, endsAt: { gt: new Date() } }, data: { bid: amount, bidderId: character.id } });
    if (moved.count !== 1) throw new Conflict();
    const name = await lotName(tx, lot);
    if (lot.bidderId && lot.bid !== null && lot.bidderId !== character.id) {
      await tx.character.update({ where: { id: lot.bidderId }, data: { bankGold: { increment: lot.bid } } });
      await tx.message.create({
        data: { fromId: character.id, toId: lot.bidderId, text: `You were outbid on ${name}: ${amount} gold. Your ${lot.bid} gold is back in your bank account.` },
      });
    }
    if (wins) {
      sold = await finish(tx, { ...lot, bid: amount, bidderId: character.id }, character.id, amount);
      return `You buy ${name} outright for ${amount} gold. It is in your bag.`;
    }
    return `You bid ${amount} gold on ${name}. If nobody bids more, it is yours when time runs out.`;
  });
}
