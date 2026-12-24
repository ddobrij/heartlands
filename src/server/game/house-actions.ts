import "server-only";
import {
  HOUSE,
  chestSize,
  cityName,
  cleanHouseName,
  housePrice,
  houseRoom,
  isHousePlot,
  sellBackPrice,
  upgradeCost,
} from "@/content/houses";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import {
  isCityKey,
  type CityKey,
} from "@/content/world";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { elixirView, hpNow, storedGearView } from "./character-view";
import { positiveInt } from "./city";
import {
  NotEnough,
  giveItems,
  saveCharacter,
  takeItems,
  type Tx,
  BagFull,
  ensureRoom,
  KIT,
  moveElixir,
} from "./inventory";
import { elixirName } from "./alchemy";
import { moveLog, moveMany, readWanted } from "./move-many";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";
import { cityOf, formatCoords, settleStamina } from "./world";

type Loaded = Exclude<
  Awaited<ReturnType<typeof loadAction>>,
  { error: Response }
>;
type Character = Loaded["character"];

/** Thrown inside a transaction with a message for the player. */
class Refuse extends Error {}

type Pos = {
  inCity: boolean;
  insideMine: string | null;
  city: string | null;
  x: number;
  y: number;
};

/** The house plot the hero stands on, or null. */
export function plotHere(c: Pos): { city: CityKey; x: number; y: number } | null {
  if (!c.inCity || c.insideMine) return null;
  const city = cityOf(c);
  return isHousePlot(city, c.x, c.y) ? { city, x: c.x, y: c.y } : null;
}

export const where = (p: { city: string; x: number; y: number }) =>
  `${cityName(p.city as CityKey)} [${formatCoords(p.x, p.y)}]`;

/** Keys that still open the door (a tenant's ends after a week). */
export const liveKey = (now: Date) => ({
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
});

async function run(character: Character, work: (tx: Tx) => Promise<string[]>) {
  try {
    const log = await db.$transaction(work);
    return Response.json({ character: await loadView(character.id), log });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough)
      return jsonError(`Not enough ${err.message}.`, 400);
    if (err instanceof Refuse) return jsonError(err.message, 400);
    throw err;
  }
}

/** GET /api/house — the house you stand at, your houses and the keys you hold. */
export async function getHouse() {
  const player = await getCurrentPlayer();
  const me =
    player &&
    (await db.character.findUnique({ where: { playerId: player.id } }));
  if (!me) return jsonError("not logged in", 401);
  const now = new Date();
  const plot = plotHere(me);
  const house = plot
    ? await db.house.findUnique({
        where: { city_x_y: plot },
        include: {
          owner: { select: { id: true, name: true } },
          items: true,
          keys: {
            where: liveKey(now),
            include: { character: { select: { name: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
      })
    : null;
  const owner = house?.owner ?? null;
  const mine = owner?.id === me.id;
  const myKey = house?.keys.find((k) => k.characterId === me.id) ?? null;
  const opens = mine || (myKey !== null && !myKey.expiresAt);
  const friends = house?.keys.filter((k) => !k.expiresAt).length ?? 0;
  const chestGear = house && owner && opens ? await db.gear.findMany({ where: { stored: house.id }, orderBy: { power: "desc" } }) : [];
  const chestElixirs = house && owner && opens ? await db.elixir.findMany({ where: { place: house.id, quantity: { gt: 0 } } }) : [];
  const tenants = house?.keys.filter((k) => k.expiresAt).length ?? 0;
  const owned = await db.house.findMany({
    where: { ownerId: me.id },
    orderBy: { boughtAt: "asc" },
  });
  const keys = await db.houseKey.findMany({
    where: { characterId: me.id, ...liveKey(now) },
    include: { house: { include: { owner: { select: { name: true } } } } },
  });
  return Response.json({
    here: plot
      ? {
          city: plot.city,
          x: plot.x,
          y: plot.y,
          price: housePrice(plot.city),
          owner: owner ? { name: owner.name, mine } : null,
          name: owner ? house!.name : null,
          level: house && owner ? house.level : 1,
          rentPrice: owner ? house!.rentPrice : 0,
          salePrice: owner ? house!.salePrice : 0,
          upgradeCost:
            house && owner && house.level < HOUSE.maxLevel
              ? upgradeCost(plot.city, house.level)
              : null,
          sellBack:
            house && owner ? sellBackPrice(plot.city, house.level) : null,
          chestSize: chestSize(house && owner ? house.level : 1),
          chest: opens
            ? house!.items
                .filter((i) => Object.hasOwn(ITEMS, i.item))
                .map((i) => ({
                  key: i.item,
                  name: ITEMS[i.item as ItemKey].name,
                  description: (ITEMS[i.item as ItemKey] as ItemDef).description,
                  quantity: i.quantity,
                  price: ITEMS[i.item as ItemKey].price,
                }))
            : null,
          chestGear: opens ? chestGear.map(storedGearView) : null,
          chestElixirs: opens ? chestElixirs.map(elixirView).sort((a, b) => a.name.localeCompare(b.name)) : null,
          keys: mine
            ? house!.keys.map((k) => ({
                name: k.character.name,
                until: k.expiresAt,
              }))
            : null,
          myKey: myKey ? { until: myKey.expiresAt } : null,
          freeKeys: owner ? HOUSE.maxKeys - friends : HOUSE.maxKeys,
          freeRooms: owner ? HOUSE.maxTenants - tenants : HOUSE.maxTenants,
        }
      : null,
    taken: me.inCity
      ? (
          await db.house.findMany({
            where: { city: me.city, ownerId: { not: null } },
            select: { x: true, y: true, ownerId: true },
          })
        ).map((h) => ({
          x: h.x,
          y: h.y,
          mine: h.ownerId === me.id,
        }))
      : [],
    mine: owned.map((h) => ({
      id: h.id,
      city: h.city,
      x: h.x,
      y: h.y,
      name: h.name,
      level: h.level,
    })),
    keys: keys
      .filter((k) => k.house.owner)
      .map((k) => ({
        id: k.house.id,
        city: k.house.city,
        x: k.house.x,
        y: k.house.y,
        name: k.house.name,
        owner: k.house.owner!.name,
        until: k.expiresAt,
      })),
  });
}

/** POST /api/house — { action, … }. */
export async function houseAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (body.action === "home") return goHome(character, body.id);

  const plot = plotHere(character);
  if (!plot)
    return jsonError(
      "There is no house here. Houses line the city walls.",
      400,
    );
  const now = new Date();
  const house = await db.house.findUnique({ where: { city_x_y: plot } });
  const owned = house?.ownerId ? house : null;
  const mine = owned?.ownerId === character.id;

  if (body.action === "buy") return buy(character, plot, owned);
  if (!owned)
    return jsonError("Nobody lives here. The house is for sale.", 400);

  if (body.action === "rest") {
    const key = mine
      ? null
      : await db.houseKey.findFirst({
          where: {
            houseId: owned.id,
            characterId: character.id,
            ...liveKey(now),
          },
        });
    if (!mine && !key)
      return jsonError(
        "The door is locked. Ask the owner for a key, or rent a room.",
        400,
      );
    return run(character, async (tx) => {
      await saveCharacter(tx, character, {
        hp: Math.max(character.maxHp, hpNow(character, now)),
        hpUpdatedAt: now,
        mana: character.maxMana,
        stamina: character.maxStamina,
        staminaUpdatedAt: now,
      });
      return [
        mine
          ? "You sleep in your own bed. Fully rested."
          : `You rest in ${owned.name ?? "the house"}. Fully rested.`,
      ];
    });
  }

  if (body.action === "rent") {
    if (mine) return jsonError("It is your own house.", 400);
    if (owned.rentPrice <= 0)
      return jsonError("The owner does not let this house.", 400);
    if (character.gold < owned.rentPrice)
      return jsonError(
        `A week costs ${owned.rentPrice} gold. You have ${character.gold}.`,
        400,
      );
    const price = owned.rentPrice;
    return run(character, async (tx) => {
      await tx.houseKey.deleteMany({
        where: { houseId: owned.id, expiresAt: { lte: now } },
      });
      const old = await tx.houseKey.findUnique({
        where: {
          houseId_characterId: { houseId: owned.id, characterId: character.id },
        },
      });
      if (old && !old.expiresAt)
        throw new Refuse("You already hold a key from the owner.");
      if (
        !old &&
        (await tx.houseKey.count({
          where: { houseId: owned.id, expiresAt: { not: null } },
        })) >= HOUSE.maxTenants
      )
        throw new Refuse("Every room is taken. Try later.");
      const until = new Date(
        Math.max(now.getTime(), old?.expiresAt?.getTime() ?? 0) +
          HOUSE.rentDays * 86_400_000,
      );
      const same = await tx.house.updateMany({
        where: { id: owned.id, version: owned.version, rentPrice: price },
        data: { version: { increment: 1 } },
      });
      if (same.count !== 1)
        throw new Refuse("The owner changed the terms — look again.");
      await saveCharacter(tx, character, { gold: { decrement: price } });
      await tx.character.update({
        where: { id: owned.ownerId! },
        data: { gold: { increment: price } },
      });
      await tx.houseKey.upsert({
        where: {
          houseId_characterId: { houseId: owned.id, characterId: character.id },
        },
        create: {
          houseId: owned.id,
          characterId: character.id,
          expiresAt: until,
        },
        update: { expiresAt: until },
      });
      await tx.message.create({
        data: {
          fromId: character.id,
          toId: owned.ownerId!,
          text: `I rent a room in your house in ${where(owned)} for ${HOUSE.rentDays} days.`,
          parcel: `${price} gold`,
        },
      });
      countGold(["passed", "house_rent", price]);
      return [
        `You rent a room for ${HOUSE.rentDays} days (−${price} gold). Rest here whenever you like.`,
      ];
    });
  }

  if (body.action === "put" || body.action === "take" || body.action === "put_all" || body.action === "put_gear" || body.action === "take_gear" || body.action === "put_elixir" || body.action === "take_elixir" || body.action === "put_many" || body.action === "take_many") {
    // The owner and friends with a key open the chest; tenants do not.
    const friend = mine
      ? null
      : await db.houseKey.findFirst({
          where: {
            houseId: owned.id,
            characterId: character.id,
            expiresAt: null,
          },
        });
    if (!mine && !friend)
      return jsonError(
        "Only the owner and friends with a key open the chest.",
        400,
      );
    return chest(character, owned, body);
  }

  if (!mine) return jsonError("Only the owner can do that.", 400);
  const ownerOnly = {
    id: owned.id,
    ownerId: character.id,
    version: owned.version,
  };
  const bump = async (tx: Tx, data: Record<string, unknown>) => {
    const ok = await tx.house.updateMany({
      where: ownerOnly,
      data: { ...data, version: { increment: 1 } },
    });
    if (ok.count !== 1) throw new Conflict();
  };

  if (body.action === "name") {
    const name = cleanHouseName(body.name);
    if (!name)
      return jsonError(
        `A sign of ${HOUSE.nameMin}–${HOUSE.nameMax} letters.`,
        400,
      );
    return run(character, async (tx) => {
      await bump(tx, { name });
      return [`A new sign hangs over the door: «${name}».`];
    });
  }

  if (body.action === "upgrade") {
    if (owned.level >= HOUSE.maxLevel)
      return jsonError("The house cannot grow any bigger.", 400);
    const cost = upgradeCost(plot.city, owned.level);
    if (character.gold < cost)
      return jsonError(
        `Raising the house costs ${cost} gold. You have ${character.gold}.`,
        400,
      );
    return run(character, async (tx) => {
      await bump(tx, { level: owned.level + 1 });
      await saveCharacter(tx, character, { gold: { decrement: cost } });
      countGold(["spent", "houses", cost]);
      return [
        `Builders add a floor. The house is level ${owned.level + 1}; the chest holds ${chestSize(owned.level + 1)} things (−${cost} gold).`,
      ];
    });
  }

  if (body.action === "give_key" || body.action === "take_key") {
    if (typeof body.name !== "string" || !body.name.trim())
      return jsonError("Whose key?", 400);
    const who = await db.character.findUnique({
      where: { nameKey: body.name.trim().toLowerCase() },
      select: { id: true, name: true },
    });
    if (!who) return jsonError("No hero by that name.", 404);
    if (who.id === character.id)
      return jsonError("You already have every key.", 400);
    if (body.action === "take_key") {
      return run(character, async (tx) => {
        await bump(tx, {});
        const gone = await tx.houseKey.deleteMany({
          where: { houseId: owned.id, characterId: who.id },
        });
        if (gone.count === 0) throw new Refuse(`${who.name} has no key.`);
        return [`You take the key back from ${who.name}.`];
      });
    }
    return run(character, async (tx) => {
      await bump(tx, {});
      await tx.houseKey.deleteMany({
        where: { houseId: owned.id, expiresAt: { lte: now } },
      });
      const old = await tx.houseKey.findUnique({
        where: {
          houseId_characterId: { houseId: owned.id, characterId: who.id },
        },
      });
      if (old && !old.expiresAt)
        throw new Refuse(`${who.name} already has a key.`);
      if (
        !old &&
        (await tx.houseKey.count({
          where: { houseId: owned.id, expiresAt: null },
        })) >= HOUSE.maxKeys
      )
        throw new Refuse(`A house has at most ${HOUSE.maxKeys} keys.`);
      await tx.houseKey.upsert({
        where: {
          houseId_characterId: { houseId: owned.id, characterId: who.id },
        },
        create: { houseId: owned.id, characterId: who.id },
        update: { expiresAt: null },
      });
      await tx.message.create({
        data: {
          fromId: character.id,
          toId: who.id,
          text: `Here is a key to my house in ${where(owned)}. Come and rest whenever you like.`,
        },
      });
      return [
        `You give ${who.name} a key. They can rest in your house and open the chest.`,
      ];
    });
  }

  if (body.action === "rent_price" || body.action === "sale_price") {
    const max = body.action === "rent_price" ? HOUSE.maxRent : HOUSE.maxSale;
    const price = body.price === 0 ? 0 : positiveInt(body.price, max);
    if (price === null) return jsonError(`A price from 0 to ${max}.`, 400);
    if (body.action === "rent_price") {
      return run(character, async (tx) => {
        await bump(tx, { rentPrice: price });
        return [
          price
            ? `Rooms are let for ${price} gold a week.`
            : "You stop letting rooms.",
        ];
      });
    }
    return run(character, async (tx) => {
      if (
        price > 0 &&
        (await chestUsed(tx, owned.id)) > 0
      )
        throw new Refuse("Empty the chest before you sell.");
      await bump(tx, { salePrice: price });
      return [
        price
          ? `The house is for sale for ${price} gold. The gold comes to you by letter.`
          : "You take the house off the market.",
      ];
    });
  }

  if (body.action === "sell") {
    const back = sellBackPrice(plot.city, owned.level);
    return run(character, async (tx) => {
      if ((await chestUsed(tx, owned.id)) > 0)
        throw new Refuse("Empty the chest first.");
      await bump(tx, {
        ownerId: null,
        name: null,
        level: 1,
        rentPrice: 0,
        salePrice: 0,
        boughtAt: null,
      });
      await tx.houseKey.deleteMany({ where: { houseId: owned.id } });
      await tx.chatMessage.deleteMany({ where: { room: houseRoom(owned.id) } });
      await saveCharacter(tx, character, { gold: { increment: back } });
      countGold(["earned", "house_sold_back", back]);
      return [
        `You sell the house back to ${cityName(plot.city)} for ${back} gold.`,
      ];
    });
  }

  return jsonError("Unknown action.", 400);
}

/** Put into or take from the house chest (owner and friends; checked by the caller). */
/** Places taken in a house chest: things, stored gear and elixirs (one place a piece). */
async function chestUsed(tx: Tx, houseId: string) {
  const [held, gear, elixirs] = await Promise.all([
    tx.houseItem.aggregate({ where: { houseId }, _sum: { quantity: true } }),
    tx.gear.count({ where: { stored: houseId } }),
    tx.elixir.aggregate({ where: { place: houseId }, _sum: { quantity: true } }),
  ]);
  return (held._sum.quantity ?? 0) + gear + (elixirs._sum.quantity ?? 0);
}

async function chest(
  character: Character,
  owned: { id: string; level: number; salePrice: number; version: number },
  body: Record<string, unknown>,
) {
  const bump = async (tx: Tx) => {
    const ok = await tx.house.updateMany({
      where: { id: owned.id, version: owned.version },
      data: { version: { increment: 1 } },
    });
    if (ok.count !== 1) throw new Conflict();
  };
  if (body.action === "put_many" || body.action === "take_many") {
    // Everything ticked in the list, as far as there is room.
    const wanted = readWanted(body.things);
    if (!wanted) return jsonError("Nothing is selected.", 400);
    const toBag = body.action === "take_many";
    if (!toBag && owned.salePrice > 0) return jsonError("The house is for sale. Take it off the market first.", 400);
    return run(character, async (tx) => {
      await bump(tx);
      await saveCharacter(tx, character, {});
      const room = toBag ? undefined : chestSize(owned.level) - (await chestUsed(tx, owned.id));
      return moveLog(await moveMany(tx, character.id, owned.id, toBag, wanted, room), owned.id, toBag);
    });
  }
  if (body.action === "put_gear" || body.action === "take_gear") {
    if (typeof body.gearId !== "string") return jsonError("Which piece?", 400);
    const gearId = body.gearId;
    if (body.action === "put_gear") {
      if (owned.salePrice > 0) return jsonError("The house is for sale. Take it off the market first.", 400);
      const piece = character.gear.find((g) => g.id === gearId);
      if (!piece) return jsonError("It is not in your bag.", 404);
      if (piece.equipped) return jsonError("Take it off first.", 400);
      if (piece.listed) return jsonError("It is on sale at the market.", 400);
      return run(character, async (tx) => {
        if ((await chestUsed(tx, owned.id)) >= chestSize(owned.level)) throw new Refuse("The chest is full. Raise the house to make it bigger.");
        await bump(tx);
        await saveCharacter(tx, character, {});
        const moved = await tx.gear.updateMany({ where: { id: gearId, ownerId: character.id, equipped: false, listed: false, stored: null }, data: { stored: owned.id } });
        if (moved.count !== 1) throw new Conflict();
        return [`You put ${piece.name} into the chest.`];
      });
    }
    return run(character, async (tx) => {
      await bump(tx);
      await saveCharacter(tx, character, {});
      await ensureRoom(tx, character.id, 1);
      const piece = await tx.gear.findFirst({ where: { id: gearId, stored: owned.id } });
      if (!piece) throw new Refuse("It is not in the chest.");
      // Whoever takes it from the chest owns it now.
      const moved = await tx.gear.updateMany({ where: { id: gearId, stored: owned.id }, data: { stored: null, ownerId: character.id, equipped: false } });
      if (moved.count !== 1) throw new Conflict();
      return [`You take ${piece.name} from the chest.`];
    });
  }
  if (body.action === "put_elixir" || body.action === "take_elixir") {
    const count = positiveInt(body.quantity);
    if (typeof body.id !== "string" || !count) return jsonError("Which elixir and how many?", 400);
    const id = body.id;
    if (body.action === "put_elixir") {
      if (owned.salePrice > 0) return jsonError("The house is for sale. Take it off the market first.", 400);
      return run(character, async (tx) => {
        const room = chestSize(owned.level) - (await chestUsed(tx, owned.id));
        if (count > room) throw new Refuse(room > 0 ? `The chest has room for ${room} more.` : "The chest is full. Raise the house to make it bigger.");
        await bump(tx);
        await saveCharacter(tx, character, {});
        // It stays under the hero who put it in; whoever takes it out owns it.
        const row = await moveElixir(tx, { id, place: KIT, characterId: character.id }, { characterId: character.id, place: owned.id }, count);
        return [`You put ${count} ${elixirName(row)} into the chest.`];
      });
    }
    return run(character, async (tx) => {
      await bump(tx);
      await saveCharacter(tx, character, {});
      const row = await moveElixir(tx, { id, place: owned.id }, { characterId: character.id, place: KIT }, count);
      return [`You take ${count} ${elixirName(row)} from the chest.`];
    });
  }
  if (body.action === "put_all") {
    if (owned.salePrice > 0)
      return jsonError(
        "The house is for sale. Take it off the market first.",
        400,
      );
    // Everything in the bag goes in, stack by stack, while the chest has room.
    return run(character, async (tx) => {
      let room = chestSize(owned.level) - (await chestUsed(tx, owned.id));
      if (room <= 0)
        throw new Refuse("The chest is full. Raise the house to make it bigger.");
      const bag = await tx.inventoryItem.findMany({
        where: { characterId: character.id, quantity: { gt: 0 } },
        orderBy: { item: "asc" },
      });
      const moved: Partial<Record<ItemKey, number>> = {};
      for (const b of bag) {
        if (room <= 0) break;
        if (!Object.hasOwn(ITEMS, b.item)) continue;
        const n = Math.min(b.quantity, room);
        moved[b.item as ItemKey] = n;
        room -= n;
      }
      const keys = Object.keys(moved) as ItemKey[];
      if (keys.length === 0) throw new Refuse("Your bag is empty.");
      await bump(tx);
      await saveCharacter(tx, character, {});
      await takeItems(tx, character.id, moved);
      for (const item of keys) {
        const quantity = moved[item]!;
        await tx.houseItem.upsert({
          where: { houseId_item: { houseId: owned.id, item } },
          create: { houseId: owned.id, item, quantity },
          update: { quantity: { increment: quantity } },
        });
      }
      const total = keys.reduce((n, k) => n + moved[k]!, 0);
      const left = bag.reduce((n, b) => n + b.quantity, 0) - total;
      return [
        left > 0
          ? `You put ${total} things into the chest. ${left} did not fit.`
          : `You put everything from your bag into the chest: ${total} things.`,
      ];
    });
  }
  const quantity = positiveInt(body.quantity);
  if (
    typeof body.item !== "string" ||
    !Object.hasOwn(ITEMS, body.item) ||
    !quantity
  )
    return jsonError("What and how many?", 400);
  const item = body.item as ItemKey;
  if (body.action === "put") {
    if (owned.salePrice > 0)
      return jsonError(
        "The house is for sale. Take it off the market first.",
        400,
      );
    return run(character, async (tx) => {
      const room = chestSize(owned.level) - (await chestUsed(tx, owned.id));
      if (quantity > room)
        throw new Refuse(
          room > 0
            ? `The chest has room for ${room} more.`
            : "The chest is full. Raise the house to make it bigger.",
        );
      await bump(tx);
      await saveCharacter(tx, character, {});
      await takeItems(tx, character.id, { [item]: quantity });
      await tx.houseItem.upsert({
        where: { houseId_item: { houseId: owned.id, item } },
        create: { houseId: owned.id, item, quantity },
        update: { quantity: { increment: quantity } },
      });
      return [`You put ${quantity} ${ITEMS[item].name} into the chest.`];
    });
  }
  return run(character, async (tx) => {
    await bump(tx);
    await saveCharacter(tx, character, {});
    const got = await tx.houseItem.updateMany({
      where: { houseId: owned.id, item, quantity: { gte: quantity } },
      data: { quantity: { decrement: quantity } },
    });
    if (got.count !== 1)
      throw new NotEnough(`${ITEMS[item].name} in the chest`);
    await tx.houseItem.deleteMany({
      where: { houseId: owned.id, quantity: { lte: 0 } },
    });
    await giveItems(tx, character.id, { [item]: quantity });
    return [`You take ${quantity} ${ITEMS[item].name} from the chest.`];
  });
}

async function buy(
  character: Character,
  plot: { city: CityKey; x: number; y: number },
  owned: {
    id: string;
    ownerId: string | null;
    salePrice: number;
    version: number;
    name: string | null;
    city: string;
    x: number;
    y: number;
  } | null,
) {
  if (owned?.ownerId === character.id)
    return jsonError("It is already yours.", 400);
  if (owned && owned.salePrice <= 0)
    return jsonError(
      "Somebody lives here, and the house is not for sale.",
      400,
    );
  const price = owned ? owned.salePrice : housePrice(plot.city);
  const mineNow = await db.house.findMany({
    where: { ownerId: character.id },
    select: { city: true },
  });
  if (mineNow.length >= HOUSE.maxOwned)
    return jsonError("You already have a house. A hero owns only one.", 400);
  if (character.gold < price)
    return jsonError(
      `The house costs ${price} gold. You have ${character.gold}.`,
      400,
    );
  const now = new Date();
  return run(character, async (tx) => {
    await saveCharacter(tx, character, { gold: { decrement: price } });
    if (owned) {
      const ok = await tx.house.updateMany({
        where: {
          id: owned.id,
          version: owned.version,
          ownerId: owned.ownerId,
          salePrice: price,
        },
        data: {
          ownerId: character.id,
          name: null,
          rentPrice: 0,
          salePrice: 0,
          boughtAt: now,
          version: { increment: 1 },
        },
      });
      if (ok.count !== 1)
        throw new Refuse("The house changed hands — look again.");
      await tx.houseKey.deleteMany({ where: { houseId: owned.id } });
      await tx.chatMessage.deleteMany({ where: { room: houseRoom(owned.id) } });
      await tx.character.update({
        where: { id: owned.ownerId! },
        data: { gold: { increment: price } },
      });
      await tx.message.create({
        data: {
          fromId: character.id,
          toId: owned.ownerId!,
          text: `I bought your house in ${where(owned)}.`,
          parcel: `${price} gold`,
        },
      });
      countGold(["passed", "house_sale", price]);
      return [
        `You buy the house in ${where(plot)} for ${price} gold. Welcome home!`,
      ];
    }
    // A free house: a row is made the first time, or an old one is taken over (its chest and keys cleared).
    const row = await tx.house.upsert({
      where: { city_x_y: plot },
      create: { ...plot },
      update: {},
    });
    const ok = await tx.house.updateMany({
      where: { id: row.id, ownerId: null },
      data: {
        ownerId: character.id,
        name: null,
        level: 1,
        rentPrice: 0,
        salePrice: 0,
        boughtAt: now,
        version: { increment: 1 },
      },
    });
    if (ok.count !== 1) throw new Refuse("Somebody bought it a moment ago.");
    await tx.houseItem.deleteMany({ where: { houseId: row.id } });
    await tx.elixir.deleteMany({ where: { place: row.id } });
    await tx.houseKey.deleteMany({ where: { houseId: row.id } });
    await tx.chatMessage.deleteMany({ where: { room: houseRoom(row.id) } });
    countGold(["spent", "houses", price]);
    return [
      `You buy the house in ${where(plot)} for ${price} gold. Welcome home!`,
    ];
  });
}

/** Walk home from anywhere, like travelling by map: to your own house or to one you hold a key to. */
async function goHome(character: Character, id: unknown) {
  if (character.insideMine)
    return jsonError("Climb out of the mine first.", 400);
  if (typeof id !== "string") return jsonError("Which house?", 400);
  const now = new Date();
  const house = await db.house.findFirst({
    where: {
      id,
      ownerId: { not: null },
      OR: [
        { ownerId: character.id },
        { keys: { some: { characterId: character.id, ...liveKey(now) } } },
      ],
    },
  });
  if (!house || !isCityKey(house.city))
    return jsonError("You have no key to that house.", 404);
  const stamina = settleStamina(character, now);
  if (stamina.value < HOUSE.homeStamina)
    return jsonError(
      `The road home takes ${HOUSE.homeStamina} stamina. Eat, drink or rest at the inn.`,
      400,
    );
  return run(character, async (tx) => {
    await saveCharacter(tx, character, {
      inCity: true,
      city: house.city,
      x: house.x,
      y: house.y,
      stamina: stamina.value - HOUSE.homeStamina,
      staminaUpdatedAt: stamina.updatedAt,
    });
    return [
      house.ownerId === character.id
        ? `You take the short way home and stand at your door in ${where(house)}.`
        : `The key warms in your hand, and you stand at the door in ${where(house)}.`,
    ];
  });
}
