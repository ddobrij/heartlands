import "server-only";
import { progressTutorial } from "./tutorial-progress";
import { CITY, DRINKS } from "@/content/city";
import { ITEMS, type ItemKey } from "@/content/items";
import { type BuildingKey } from "@/content/world";
import { atBuilding, buildingName, cityOf, settleStamina } from "./world";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { addExperience } from "./character";
import { hpNow, hpSettle, storedGearView } from "./character-view";
import { healTo } from "./regen";
import { checkCounts, gearPawnPrice, pawnPrice, positiveInt, tradingUpChance } from "./city";
import { NotEnough, countsText, ensureRoom, giveItems, saveCharacter, takeItems, type Tx, BagFull, KIT, VAULT, moveElixir } from "./inventory";
import { elixirName } from "./alchemy";
import { moveLog, moveMany, readWanted } from "./move-many";
import { takesPlace } from "@/content/bag";
import { loadAction } from "./load";
import { serverRng } from "./rng";
import { noteTry } from "./trade-try";
import { growFromDeal, tradeFrom } from "./trading";
import { cleanText, waitSeconds } from "./talk";
import { clanRoom, rankOf } from "@/content/clans";
import { ONLINE_MINUTES } from "./clan-actions";
import { mailBlocked } from "./social-actions";
import { Conflict, loadView } from "./view";

type Loaded = Exclude<Awaited<ReturnType<typeof loadAction>>, { error: Response }>;
type Character = Loaded["character"];

/** Thrown inside a transaction with a message for the player. */
class Refuse extends Error {}

const at = (c: { inCity: boolean; x: number; y: number }, b: BuildingKey) =>
  atBuilding(c, b);

/** Common start: logged in, not fighting, standing in the building. */
async function enter(request: Request, building: BuildingKey) {
  const loaded = await loadAction(request);
  if (loaded.error) return { error: loaded.error };
  if (loaded.character.fight) return { error: jsonError("You are in a fight!", 400) };
  if (!at(loaded.character, building)) return { error: jsonError(`Go to ${buildingName(building, cityOf(loaded.character))} first.`, 400) };
  return { character: loaded.character, body: loaded.body };
}

async function anywhere(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return { error: loaded.error };
  return { character: loaded.character, body: loaded.body };
}

/** Runs a transaction and turns known problems into friendly errors. `then` runs once it is saved and adds its lines. */
async function run(character: Character, work: (tx: Tx) => Promise<string[]>, then?: () => Promise<string[]>) {
  try {
    const log = await db.$transaction(work);
    if (then) log.push(...(await then()));
    return Response.json({ character: await loadView(character.id), log });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`Not enough ${err.message}.`, 400);
    if (err instanceof Refuse) return jsonError(err.message, 400);
    throw err;
  }
}

async function currentCharacter() {
  const player = await getCurrentPlayer();
  if (!player) return null;
  return db.character.findUnique({ where: { playerId: player.id } });
}

// ---------- Tavern ----------

/** POST /api/tavern — { drink }: buy a drink at the bar. */
export async function drink(request: Request) {
  const e = await enter(request, "tavern");
  if (e.error) return e.error;
  const { character, body } = e;
  if (typeof body.drink !== "string" || !Object.hasOwn(DRINKS, body.drink)) return jsonError("The barkeeper shrugs.", 400);
  const d = DRINKS[body.drink as keyof typeof DRINKS];
  if (character.gold < d.price) return jsonError(`${d.name} costs ${d.price} gold. You have ${character.gold}.`, 400);

  const now = new Date();
  let data: Parameters<typeof saveCharacter>[2];
  if (d.restores === "hp") {
    const hp = hpSettle(character, now);
    data = { hp: healTo(hp.value, character.maxHp, d.amount), hpUpdatedAt: hp.updatedAt };
  } else if (d.restores === "stamina") {
    const st = settleStamina(character, now);
    data = { stamina: Math.min(character.maxStamina, st.value + d.amount), staminaUpdatedAt: st.updatedAt };
  } else {
    data = { mana: Math.min(character.maxMana, character.mana + d.amount) };
  }
  return run(character, async (tx) => {
    await saveCharacter(tx, character, { ...data, gold: { decrement: d.price } });
    countGold(["spent", "tavern", d.price]);
    return [d.line];
  });
}

function chatRoom(value: unknown) {
  return value === "bath" ? "bath" : value === "clan" ? "clan" : "tavern";
}

/** GET /api/chat?room=tavern|bath|clan — the clan's only for its members, with who of them is in the game; recent = said in the last 10 minutes. */
export async function getChat(request: Request) {
  const me = await currentCharacter();
  if (!me) return jsonError("not logged in", 401);
  const room = chatRoom(new URL(request.url).searchParams.get("room"));
  if (room === "clan" && !me.clanId) return jsonError("You are not in a clan.", 400);
  const key = room === "clan" ? clanRoom(me.clanId!) : room;
  const recent = await db.chatMessage.count({ where: { room: key, createdAt: { gte: new Date(Date.now() - 600_000) } } });
  const clan =
    room === "clan"
      ? await db.clan.findUnique({
          where: { id: me.clanId! },
          select: {
            name: true,
            tag: true,
            members: { where: { updatedAt: { gt: new Date(Date.now() - ONLINE_MINUTES * 60_000) } }, select: { name: true, clanRank: true }, orderBy: { level: "desc" } },
          },
        })
      : null;
  const messages = await db.chatMessage.findMany({
    where: { room: key },
    orderBy: { createdAt: "desc" },
    take: CITY.chatShown,
    include: {
      author: { select: { name: true, level: true, clan: { select: { tag: true } } } },
      replyTo: { select: { text: true, author: { select: { name: true } } } },
    },
  });
  return Response.json({
    room,
    recent,
    clan: clan && { name: clan.name, tag: clan.tag, online: clan.members.map((m) => ({ name: m.name, rank: rankOf(m.clanRank) })) },
    messages: messages.map((m) => ({ id: m.id, name: m.author.name, level: m.author.level, tag: m.author.clan?.tag ?? null, text: m.text, at: m.createdAt, replyTo: m.replyTo && { name: m.replyTo.author.name, text: m.replyTo.text } })),
  });
}

/** POST /api/chat — { text, room, replyTo? }. In the tavern and in a clan a line can answer another one (replyTo: its id). Every room is spoken in from anywhere. */
export async function postChat(request: Request) {
  const raw = await request.clone().json().catch(() => ({}));
  const room = chatRoom((raw as { room?: unknown }).room);
  const e = await anywhere(request);
  if (e.error) return e.error;
  const { character, body } = e;
  if (room === "clan" && !character.clanId) return jsonError("You are not in a clan.", 400);
  const text = cleanText(body.text, CITY.chatLength);
  if (!text.ok) return jsonError(text.reason, 400);
  const last = await db.chatMessage.findFirst({ where: { authorId: character.id }, orderBy: { createdAt: "desc" } });
  const wait = waitSeconds(last?.createdAt, new Date(), CITY.chatCooldownSeconds);
  if (wait > 0) return jsonError(`Not so fast — wait ${wait} s.`, 429);
  let replyToId: string | null = null;
  const key = room === "clan" ? clanRoom(character.clanId!) : room;
  if (room !== "bath" && typeof body.replyTo === "string") {
    // Only a line of this very room: what is said in another clan or in a house must not be quoted here.
    const line = await db.chatMessage.findFirst({ where: { id: body.replyTo, room: key }, select: { id: true } });
    if (!line) return jsonError("That message is gone.", 404);
    replyToId = line.id;
  }
  await db.chatMessage.create({
    data: { authorId: character.id, replyToId, room: key, text: text.text.replace(/\n+/g, " ") },
  });
  const log = await progressTutorial(character.id, "chat");
  return Response.json({ character: await loadView(character.id), log });
}

// ---------- Bank ----------

/**
 * POST /api/bank — { action: "deposit" | "withdraw", gold } or
 * { action: "store" | "take", item, quantity } or
 * { action: "store_elixir" | "take_elixir", id, quantity } (elixirs and poison vials) or
 * { action: "store_many" | "take_many", things: [{ kind, id, quantity }] } (everything ticked in the list).
 */
export async function bank(request: Request) {
  const e = await enter(request, "bank");
  if (e.error) return e.error;
  const { character, body } = e;

  if (body.action === "deposit" || body.action === "withdraw") {
    const gold = positiveInt(body.gold);
    if (!gold) return jsonError("How much gold?", 400);
    const deposit = body.action === "deposit";
    if (deposit && character.gold < gold) return jsonError(`You have only ${character.gold} gold.`, 400);
    if (!deposit && character.bankGold < gold) return jsonError(`Your account holds only ${character.bankGold} gold.`, 400);
    return run(character, async (tx) => {
      await saveCharacter(
        tx,
        character,
        deposit ? { gold: { decrement: gold }, bankGold: { increment: gold } } : { gold: { increment: gold }, bankGold: { decrement: gold } },
      );
      return [deposit ? `You put ${gold} gold into your account.` : `You take ${gold} gold from your account.`];
    });
  }

  if (body.action === "store_many" || body.action === "take_many") {
    const wanted = readWanted(body.things);
    if (!wanted) return jsonError("Nothing is selected.", 400);
    const toBag = body.action === "take_many";
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      return moveLog(await moveMany(tx, character.id, VAULT, toBag, wanted), VAULT, toBag);
    });
  }

  if (body.action === "store_gear" || body.action === "take_gear") {
    if (typeof body.gearId !== "string") return jsonError("Which piece?", 400);
    const gearId = body.gearId;
    if (body.action === "store_gear") {
      const piece = character.gear.find((g) => g.id === gearId);
      if (!piece) return jsonError("It is not in your bag.", 404);
      if (piece.equipped) return jsonError("Take it off first.", 400);
      if (piece.listed) return jsonError("It is on sale at the market.", 400);
      return run(character, async (tx) => {
        await saveCharacter(tx, character, {});
        const moved = await tx.gear.updateMany({ where: { id: gearId, ownerId: character.id, equipped: false, listed: false, stored: null }, data: { stored: "bank" } });
        if (moved.count !== 1) throw new Conflict();
        return [`${piece.name} goes into the vault.`];
      });
    }
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      await ensureRoom(tx, character.id, 1);
      const piece = await tx.gear.findFirst({ where: { id: gearId, ownerId: character.id, stored: "bank" } });
      if (!piece) throw new Refuse("It is not in the vault.");
      const moved = await tx.gear.updateMany({ where: { id: gearId, stored: "bank" }, data: { stored: null } });
      if (moved.count !== 1) throw new Conflict();
      return [`You take ${piece.name} from the vault.`];
    });
  }

  if (body.action === "store_elixir" || body.action === "take_elixir") {
    const quantity = positiveInt(body.quantity);
    if (typeof body.id !== "string" || !quantity) return jsonError("Which elixir and how many?", 400);
    const id = body.id;
    const store = body.action === "store_elixir";
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      const row = await moveElixir(
        tx,
        { id, place: store ? KIT : VAULT, characterId: character.id },
        { characterId: character.id, place: store ? VAULT : KIT },
        quantity,
      );
      return [store ? `${quantity} ${elixirName(row)} go into the vault.` : `You take ${quantity} ${elixirName(row)} from the vault.`];
    });
  }

  if (body.action === "store" || body.action === "take") {
    const quantity = positiveInt(body.quantity);
    if (typeof body.item !== "string" || !Object.hasOwn(ITEMS, body.item) || !quantity) return jsonError("What and how many?", 400);
    const item = body.item as ItemKey;
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      if (body.action === "store") {
        await takeItems(tx, character.id, { [item]: quantity });
        await tx.bankItem.upsert({
          where: { characterId_item: { characterId: character.id, item } },
          create: { characterId: character.id, item, quantity },
          update: { quantity: { increment: quantity } },
        });
        return [`${quantity} ${ITEMS[item].name} go into the vault.`];
      }
      const taken = await tx.bankItem.updateMany({
        where: { characterId: character.id, item, quantity: { gte: quantity } },
        data: { quantity: { decrement: quantity } },
      });
      if (taken.count !== 1) throw new NotEnough(`${ITEMS[item].name} in the vault`);
      await tx.bankItem.deleteMany({ where: { characterId: character.id, quantity: { lte: 0 } } });
      await giveItems(tx, character.id, { [item]: quantity });
      return [`You take ${quantity} ${ITEMS[item].name} from the vault.`];
    });
  }
  return jsonError("Unknown action.", 400);
}

// ---------- Pawnshop ----------

/** POST /api/pawnshop — sell to the pawnbroker: { item, quantity } or { gearId }. */
export async function pawn(request: Request) {
  const e = await enter(request, "pawnshop");
  if (e.error) return e.error;
  const { character, body } = e;

  let gold: number;
  let what: string;
  let sell: (tx: Tx) => Promise<void>;
  if (typeof body.gearId === "string") {
    const piece = character.gear.find((g) => g.id === body.gearId);
    if (!piece) return jsonError("You do not have that.", 404);
    if (piece.equipped) return jsonError("Take it off first.", 400);
    if (piece.listed) return jsonError("It is on sale at the market.", 400);
    gold = gearPawnPrice(piece, character.trading);
    what = piece.name;
    sell = async (tx) => {
      const gone = await tx.gear.deleteMany({ where: { id: piece.id, ownerId: character.id, equipped: false, listed: false } });
      if (gone.count !== 1) throw new Conflict();
    };
  } else {
    const quantity = positiveInt(body.quantity);
    if (typeof body.item !== "string" || !Object.hasOwn(ITEMS, body.item) || !quantity) return jsonError("What and how many?", 400);
    const item = body.item as ItemKey;
    gold = pawnPrice(item, character.trading) * quantity;
    what = `${quantity} ${ITEMS[item].name}`;
    sell = (tx) => takeItems(tx, character.id, { [item]: quantity });
  }

  const log = [`The pawnbroker counts out ${gold} gold for ${what}.`];
  let trading = character.trading;
  let progress = { xp: character.xp, level: character.level, statPoints: character.statPoints, levelsGained: 0 };
  if (serverRng.chance(tradingUpChance(trading))) {
    trading += 1;
    const xp = trading * CITY.tradingXpPerPoint;
    progress = addExperience(character, xp);
    log.push(`Trading grows to ${trading}! +${xp} experience.`);
    if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}.`);
  }
  return run(character, async (tx) => {
    await saveCharacter(tx, character, {
      gold: { increment: gold },
      trading,
      xp: progress.xp,
      level: progress.level,
      statPoints: progress.statPoints,
    });
    await sell(tx);
    countGold(["earned", "pawnshop", gold]);
    if (character.trading < CITY.tradingMax) noteTry({ heroId: character.id, side: "pawnshop", skill: character.trading, won: trading > character.trading });
    return log;
  });
}

// ---------- Market ----------

/** GET /api/market — all of your own lots and the newest of the others', newest first. */
export async function getMarket() {
  const me = await currentCharacter();
  if (!me) return jsonError("not logged in", 401);
  const include = { seller: { select: { name: true, trading: true } } };
  const [own, others] = await Promise.all([
    db.marketLot.findMany({ where: { sellerId: me.id }, orderBy: { createdAt: "desc" }, include }),
    db.marketLot.findMany({ where: { sellerId: { not: me.id } }, orderBy: { createdAt: "desc" }, take: CITY.marketShown, include }),
  ]);
  const lots = [...own, ...others].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const gearIds = lots.map((l) => l.gearId).filter((id): id is string => !!id);
  const gear = gearIds.length ? await db.gear.findMany({ where: { id: { in: gearIds } } }) : [];
  const elixirIds = lots.map((l) => l.elixirId).filter((id): id is string => !!id);
  const elixirs = elixirIds.length ? await db.elixir.findMany({ where: { id: { in: elixirIds } } }) : [];
  const gearById = new Map(gear.map((g) => [g.id, g]));
  const elixirById = new Map(elixirs.map((e) => [e.id, e]));
  return Response.json({
    lots: lots.map((l) => {
      const g = l.gearId ? gearById.get(l.gearId) : undefined;
      const e = l.elixirId ? elixirById.get(l.elixirId) : undefined;
      return {
        id: l.id,
        seller: l.seller.name,
        mine: l.sellerId === me.id,
        price: l.price,
        /** Dear enough to raise Trading. */
        grows: l.price >= (l.tradeFrom ?? tradeFrom({ item: l.item, gear: g, elixir: e }, l.seller.trading)),
        quantity: l.quantity,
        item: l.item,
        /** An elixir lot: "elixir" or "vial" (a poison vial). */
        elixir: e ? (e.poison > 0 ? "vial" : "elixir") : null,
        name: g ? g.name : e ? elixirName(e) : ITEMS[l.item as ItemKey]?.name ?? l.item ?? "?",
        /** Everything about the piece, so the buyer sees its stones, runes and wear before paying. */
        gear: g ? storedGearView(g) : null,
      };
    }),
  });
}

/**
 * POST /api/market —
 *  { action: "list", item, quantity, price }, { action: "list", elixirId, quantity, price } or { action: "list", gearId, price };
 *  { action: "buy", lotId, quantity }; { action: "cancel", lotId }.
 */
export async function market(request: Request) {
  const e = await enter(request, "market");
  if (e.error) return e.error;
  const { character, body } = e;

  if (body.action === "list") {
    const price = positiveInt(body.price, CITY.maxPrice);
    if (!price) return jsonError(`Price: a whole number from 1 to ${CITY.maxPrice}.`, 400);

    if (typeof body.gearId === "string") {
      const piece = character.gear.find((g) => g.id === body.gearId);
      if (!piece) return jsonError("You do not have that.", 404);
      if (piece.equipped) return jsonError("Take it off first.", 400);
      if (piece.listed) return jsonError("It is already on sale.", 400);
      return run(character, async (tx) => {
        // The version check in saveCharacter stops a second tap that came at the same moment.
        await saveCharacter(tx, character, {});
        const marked = await tx.gear.updateMany({ where: { id: piece.id, ownerId: character.id, equipped: false, listed: false }, data: { listed: true } });
        if (marked.count !== 1) throw new Conflict();
        await tx.marketLot.create({ data: { sellerId: character.id, gearId: piece.id, quantity: 1, price, tradeFrom: tradeFrom({ gear: piece }, character.trading) } });
        return [`${piece.name} is on sale for ${price} gold.`];
      });
    }
    const quantity = positiveInt(body.quantity);
    if (typeof body.elixirId === "string") {
      // An elixir or poison vial from the first-aid kit: it waits on the lot's own shelf (Elixir.place).
      const elixir = await db.elixir.findFirst({ where: { id: body.elixirId, characterId: character.id, place: KIT, quantity: { gt: 0 } } });
      if (!elixir) return jsonError("You don't have that elixir.", 404);
      if (!quantity || quantity > elixir.quantity) return jsonError(`You have only ${elixir.quantity}.`, 400);
      return run(character, async (tx) => {
        await saveCharacter(tx, character, {});
        const lot = await tx.marketLot.create({ data: { sellerId: character.id, quantity, price, tradeFrom: tradeFrom({ elixir }, character.trading) } });
        const shelf = lotShelf(lot.id);
        await moveElixir(tx, { id: elixir.id, place: KIT, characterId: character.id }, { characterId: character.id, place: shelf }, quantity);
        const row = await tx.elixir.findFirst({ where: { characterId: character.id, place: shelf } });
        if (!row) throw new Conflict();
        await tx.marketLot.update({ where: { id: lot.id }, data: { elixirId: row.id } });
        return [`${quantity} ${elixirName(elixir)} on sale for ${price} gold each.`];
      });
    }
    if (typeof body.item !== "string" || !Object.hasOwn(ITEMS, body.item) || !quantity) return jsonError("What and how many?", 400);
    const item = body.item as ItemKey;
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      await takeItems(tx, character.id, { [item]: quantity });
      await tx.marketLot.create({ data: { sellerId: character.id, item, quantity, price, tradeFrom: tradeFrom({ item }, character.trading) } });
      return [`${quantity} ${ITEMS[item].name} on sale for ${price} gold each.`];
    });
  }

  if (typeof body.lotId !== "string") return jsonError("Which lot?", 400);
  const lot = await db.marketLot.findUnique({ where: { id: body.lotId } });
  if (!lot) return jsonError("That lot is gone.", 404);

  if (body.action === "cancel") {
    if (lot.sellerId !== character.id) return jsonError("It is not your lot.", 400);
    return run(character, async (tx) => {
      // Only as many as are still there: a buyer may have taken some a moment ago.
      const gone = await tx.marketLot.deleteMany({ where: { id: lot.id, quantity: lot.quantity } });
      if (gone.count !== 1) throw new Conflict();
      if (lot.gearId) await tx.gear.update({ where: { id: lot.gearId }, data: { listed: false } });
      else if (lot.elixirId) await moveElixir(tx, { id: lot.elixirId, place: lotShelf(lot.id) }, { characterId: character.id, place: KIT }, lot.quantity);
      else await giveItems(tx, character.id, { [lot.item as ItemKey]: lot.quantity });
      return ["You take your goods back."];
    });
  }

  if (body.action === "buy") {
    if (lot.sellerId === character.id) return jsonError("That is your own lot.", 400);
    const quantity = lot.gearId ? 1 : positiveInt(body.quantity);
    if (!quantity || quantity > lot.quantity) return jsonError(`There are only ${lot.quantity}.`, 400);
    const cost = lot.price * quantity;
    if (character.gold < cost) return jsonError(`It costs ${cost} gold. You have ${character.gold}.`, 400);
    let goods: Parameters<typeof tradeFrom>[0] = {};
    let sellerLetter: { id: string; text: string } | undefined;
    const deal = async (tx: Tx) => {
      await saveCharacter(tx, character, { gold: { decrement: cost } });
      const taken = await tx.marketLot.updateMany({
        where: { id: lot.id, quantity: { gte: quantity } },
        data: { quantity: { decrement: quantity } },
      });
      if (taken.count !== 1) throw new Refuse("Someone bought it first.");
      await tx.marketLot.deleteMany({ where: { id: lot.id, quantity: { lte: 0 } } });
      // The seller gets the gold straight into the bank, even when offline.
      await tx.character.update({ where: { id: lot.sellerId }, data: { bankGold: { increment: cost } } });
      let name: string;
      if (lot.gearId) {
        await ensureRoom(tx, character.id, 1);
        const g = await tx.gear.update({ where: { id: lot.gearId }, data: { ownerId: character.id, listed: false, equipped: false } });
        name = g.name;
        goods = { gear: g };
      } else if (lot.elixirId) {
        const e = await moveElixir(tx, { id: lot.elixirId, place: lotShelf(lot.id) }, { characterId: character.id, place: KIT }, quantity);
        name = `${quantity} ${elixirName(e)}`;
        goods = { elixir: e };
      } else {
        await giveItems(tx, character.id, { [lot.item as ItemKey]: quantity });
        name = `${quantity} ${ITEMS[lot.item as ItemKey].name}`;
        goods = { item: lot.item };
      }
      sellerLetter = await tx.message.create({
        data: {
          fromId: character.id,
          toId: lot.sellerId,
          text: `Bought at the market: ${name} for ${cost} gold. The gold is in your bank account.`,
        },
      });
      countGold(["passed", "market", cost]);
      return [`You bought ${name} for ${cost} gold.`];
    };
    return run(character, deal, async () => {
      const from = lot.tradeFrom ?? tradeFrom(goods, (await db.character.findUniqueOrThrow({ where: { id: lot.sellerId }, select: { trading: true } })).trading);
      return growFromDeal({ sellerId: lot.sellerId, buyerId: character.id, price: lot.price, from, sellerLetter }, true);
    });
  }
  return jsonError("Unknown action.", 400);
}

/** Where the elixirs of a market lot wait (Elixir.place). */
const lotShelf = (lotId: string) => `lot:${lotId}`;

// ---------- Post ----------

/**
 * POST /api/post — send a parcel: { to, text?, gold?, items?, gear?, elixirs?: { id: count } }. Gold goes
 * straight to the receiver's bank; items, gear and elixirs wait in the letter until the receiver takes them (POST /api/parcel).
 */
export async function sendParcel(request: Request) {
  // Parcels and gold go out from anywhere (Info).
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (typeof body.to !== "string" || !body.to.trim()) return jsonError("Whom to? Type a hero's name.", 400);
  const to = await db.character.findUnique({ where: { nameKey: body.to.trim().toLowerCase() }, select: { id: true, name: true, mailMode: true } });
  if (!to) return jsonError(`There is no hero called "${body.to.trim()}".`, 400);
  if (to.id === character.id) return jsonError("Sending to yourself? Use the bank.", 400);
  const blocked = await mailBlocked(character.id, to);
  if (blocked) return jsonError(blocked, 400);
  const gold = body.gold === undefined || body.gold === 0 ? 0 : positiveInt(body.gold);
  if (gold === null) return jsonError("Gold: a whole positive number.", 400);
  const items = checkCounts(body.items);
  if (!items.ok) return jsonError(items.reason, 400);
  const gearIds = Array.isArray(body.gear) ? [...new Set(body.gear.filter((x): x is string => typeof x === "string"))] : [];
  if (gearIds.length > 10) return jsonError("At most 10 pieces of gear in one parcel.", 400);
  const pieces = character.gear.filter((g) => gearIds.includes(g.id));
  if (pieces.length !== gearIds.length) return jsonError("Some of that gear is not in your bag.", 400);
  const busyPiece = pieces.find((g) => g.equipped || g.listed);
  if (busyPiece) return jsonError(`${busyPiece.name}: ${busyPiece.equipped ? "take it off first" : "it is on sale at the market"}.`, 400);
  const vials = checkElixirCounts(body.elixirs);
  if (!vials.ok) return jsonError(vials.reason, 400);
  const elixirRows = vials.ids.length
    ? await db.elixir.findMany({ where: { id: { in: vials.ids }, characterId: character.id, place: KIT, quantity: { gt: 0 } } })
    : [];
  if (elixirRows.length !== vials.ids.length) return jsonError("Some of those elixirs are not in your first-aid kit.", 400);
  const shortElixir = elixirRows.find((e) => e.quantity < vials.counts[e.id]);
  if (shortElixir) return jsonError(`You have only ${shortElixir.quantity} ${elixirName(shortElixir)}.`, 400);
  const elixirTotal = vials.ids.reduce((a, id) => a + vials.counts[id], 0);
  if (gold === 0 && items.total === 0 && pieces.length === 0 && elixirTotal === 0) return jsonError("The parcel is empty.", 400);
  const note = body.text ? cleanText(body.text, 300) : null;
  if (note && !note.ok) return jsonError(note.reason, 400);
  const cost = gold + CITY.parcelFee;
  if (character.gold < cost) return jsonError(`You need ${cost} gold (${CITY.parcelFee} is the post fee).`, 400);

  const parcel = [
    gold ? `${gold} gold` : "",
    countsText(items.counts),
    ...elixirRows.map((e) => `${vials.counts[e.id]} ${elixirName(e)}`),
    ...pieces.map((g) => (g.title ? `«${g.title}» ` : "") + g.name),
  ]
    .filter(Boolean)
    .join(", ");
  return run(character, async (tx) => {
    await saveCharacter(tx, character, { gold: { decrement: cost } });
    await takeItems(tx, character.id, items.counts);
    if (gold) await tx.character.update({ where: { id: to.id }, data: { bankGold: { increment: gold } } });
    if (pieces.length) {
      const moved = await tx.gear.updateMany({
        where: { id: { in: gearIds }, ownerId: character.id, equipped: false, listed: false, stored: null },
        data: { ownerId: to.id, stored: PARCEL_SHELF },
      });
      if (moved.count !== pieces.length) throw new Conflict();
    }
    const letter = await tx.message.create({
      data: {
        fromId: character.id,
        toId: to.id,
        text: note?.ok ? note.text : "A parcel for you.",
        parcel,
        parcelGold: gold,
        parcelItems: items.total > 0 ? items.counts : undefined,
        parcelGear: gearIds,
        parcelElixirs: elixirTotal,
      },
    });
    // Elixirs become the receiver's at once, on the letter's own shelf, until taken.
    for (const e of elixirRows) {
      await moveElixir(tx, { id: e.id, place: KIT, characterId: character.id }, { characterId: to.id, place: mailShelf(letter.id) }, vials.counts[e.id]);
    }
    countGold(["passed", "parcels", gold], ["spent", "post", CITY.parcelFee]);
    return [`Parcel sent to ${to.name}: ${parcel}.`];
  });
}

/** Gear waiting in a letter (Gear.stored) until its receiver takes it. */
const PARCEL_SHELF = "mail";
/** Where the elixirs of a letter wait (Elixir.place) until its receiver takes them. */
const mailShelf = (letterId: string) => `mail:${letterId}`;

/** { elixirId: count } from a request: at most 10 kinds, whole positive counts. */
function checkElixirCounts(raw: unknown): { ok: true; ids: string[]; counts: Record<string, number> } | { ok: false; reason: string } {
  if (raw === undefined || raw === null) return { ok: true, ids: [], counts: {} };
  if (typeof raw !== "object" || Array.isArray(raw)) return { ok: false, reason: "Which elixirs?" };
  const counts: Record<string, number> = {};
  for (const [id, n] of Object.entries(raw as Record<string, unknown>)) {
    if (n === 0) continue;
    const count = positiveInt(n);
    if (!count) return { ok: false, reason: "Elixirs: a whole positive number of each." };
    counts[id] = count;
  }
  const ids = Object.keys(counts);
  if (ids.length > 10) return { ok: false, reason: "At most 10 kinds of elixirs in one parcel." };
  return { ok: true, ids, counts };
}

/** POST /api/parcel — { id }: take the items and gear of a letter into the bag, its elixirs into the first-aid kit. */
export async function claimParcel(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (typeof body.id !== "string") return jsonError("Which letter?", 400);
  const letter = await db.message.findFirst({ where: { id: body.id, toId: character.id } });
  if (!letter) return jsonError("There is no such letter.", 400);
  const counts = parcelCounts(letter.parcelItems);
  if (!Object.keys(counts).length && !letter.parcelGear.length && !letter.parcelElixirs) return jsonError("Nothing to take from this letter.", 400);
  if (letter.claimedAt) return jsonError("You have taken this parcel already.", 400);

  return run(character, async (tx) => {
    const taken = await tx.message.updateMany({ where: { id: letter.id, claimedAt: null }, data: { claimedAt: new Date(), readAt: letter.readAt ?? new Date() } });
    if (taken.count !== 1) throw new Refuse("You have taken this parcel already.");
    const places = Object.entries(counts).reduce((a, [k, n]) => a + (takesPlace(k) ? n : 0), 0) + letter.parcelGear.length;
    await ensureRoom(tx, character.id, places);
    await giveItems(tx, character.id, counts, true);
    if (letter.parcelGear.length) {
      await tx.gear.updateMany({ where: { id: { in: letter.parcelGear }, ownerId: character.id, stored: PARCEL_SHELF }, data: { stored: null } });
    }
    const waiting = letter.parcelElixirs ? await tx.elixir.findMany({ where: { characterId: character.id, place: mailShelf(letter.id) } }) : [];
    for (const e of waiting) {
      await moveElixir(tx, { id: e.id, place: e.place, characterId: character.id }, { characterId: character.id, place: KIT }, e.quantity);
    }
    return [waiting.length ? "The parcel is in your bag now; the elixirs are in your first-aid kit." : "The parcel is in your bag now."];
  });
}

/** The items a letter holds, read safely from its stored JSON. */
function parcelCounts(json: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!json || typeof json !== "object" || Array.isArray(json)) return out;
  for (const [k, n] of Object.entries(json as Record<string, unknown>)) {
    if (Object.hasOwn(ITEMS, k) && typeof n === "number" && Number.isInteger(n) && n > 0) out[k] = n;
  }
  return out;
}

// ---------- Shelter ----------

/** Gear left in the shared chest of the shelter (Gear.stored). */
const SHELTER_SHELF = "shelter";

/** GET /api/shelter — what lies in the shared chest. */
export async function getChest() {
  const me = await currentCharacter();
  if (!me) return jsonError("not logged in", 401);
  const [items, gear] = await Promise.all([
    db.chestItem.findMany({ where: { quantity: { gt: 0 } }, orderBy: { item: "asc" } }),
    db.gear.findMany({ where: { stored: SHELTER_SHELF }, orderBy: [{ level: "asc" }, { power: "desc" }] }),
  ]);
  return Response.json({
    items: items.filter((i) => Object.hasOwn(ITEMS, i.item)).map((i) => ({ key: i.item, name: ITEMS[i.item as ItemKey].name, quantity: i.quantity })),
    gear: gear.map(storedGearView),
  });
}

/** POST /api/shelter — { action: "rest" }, { action: "put" | "take", item, quantity } or { action: "put_gear" | "take_gear", gearId }. */
export async function shelter(request: Request) {
  const e = await enter(request, "shelter");
  if (e.error) return e.error;
  const { character, body } = e;
  const now = new Date();

  if (body.action === "rest") {
    if (character.level > CITY.shelterRestMaxLevel) {
      return jsonError(`The free bench is for newcomers up to level ${CITY.shelterRestMaxLevel}. Try the inn.`, 400);
    }
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {
        hp: Math.max(character.maxHp, hpNow(character, now)),
        hpUpdatedAt: now,
        mana: character.maxMana,
        stamina: character.maxStamina,
        staminaUpdatedAt: now,
      });
      return ["You nap on the bench. Fully rested."];
    });
  }

  // Gear: leave a loose piece for newcomers, or take one. No limit: what lies in the chest is anyone's.
  if (body.action === "put_gear" || body.action === "take_gear") {
    if (typeof body.gearId !== "string") return jsonError("Which piece?", 400);
    const gearId = body.gearId;
    if (body.action === "put_gear") {
      const piece = character.gear.find((g) => g.id === gearId);
      if (!piece) return jsonError("It is not in your bag.", 404);
      if (piece.equipped) return jsonError("Take it off first.", 400);
      if (piece.listed) return jsonError("It is on sale at the market.", 400);
      return run(character, async (tx) => {
        await saveCharacter(tx, character, {});
        const moved = await tx.gear.updateMany({
          where: { id: gearId, ownerId: character.id, equipped: false, listed: false, stored: null },
          data: { stored: SHELTER_SHELF },
        });
        if (moved.count !== 1) throw new Conflict();
        return [`You leave ${piece.name} in the chest for the newcomers. Kind of you!`];
      });
    }
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      await ensureRoom(tx, character.id, 1);
      const piece = await tx.gear.findFirst({ where: { id: gearId, stored: SHELTER_SHELF } });
      if (!piece) throw new Refuse("Someone has already taken it.");
      const moved = await tx.gear.updateMany({ where: { id: gearId, stored: SHELTER_SHELF }, data: { stored: null, ownerId: character.id, equipped: false } });
      if (moved.count !== 1) throw new Refuse("Someone has already taken it.");
      await tx.chestTake.create({ data: { characterId: character.id, quantity: 1 } });
      return [`You take ${piece.name} from the chest.`];
    });
  }

  const quantity = positiveInt(body.quantity);
  if (typeof body.item !== "string" || !Object.hasOwn(ITEMS, body.item) || !quantity) return jsonError("What and how many?", 400);
  const item = body.item as ItemKey;

  if (body.action === "put") {
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      await takeItems(tx, character.id, { [item]: quantity });
      await tx.chestItem.upsert({ where: { item }, create: { item, quantity }, update: { quantity: { increment: quantity } } });
      return [`You leave ${quantity} ${ITEMS[item].name} for the newcomers. Kind of you!`];
    });
  }
  if (body.action === "take") {
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {});
      const got = await tx.chestItem.updateMany({ where: { item, quantity: { gte: quantity } }, data: { quantity: { decrement: quantity } } });
      if (got.count !== 1) throw new NotEnough(`${ITEMS[item].name} in the chest`);
      await tx.chestItem.deleteMany({ where: { quantity: { lte: 0 } } });
      await tx.chestTake.create({ data: { characterId: character.id, quantity } });
      await giveItems(tx, character.id, { [item]: quantity });
      return [`You take ${quantity} ${ITEMS[item].name} from the chest.`];
    });
  }
  return jsonError("Unknown action.", 400);
}
