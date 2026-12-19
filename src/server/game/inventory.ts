import "server-only";
import { db } from "@/server/db/client";
import { ITEMS, type ItemKey } from "@/content/items";
import { NO_PLACE, bagSize, takesPlace } from "@/content/bag";
import { Conflict } from "./view";

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
export type Counts = Partial<Record<ItemKey, number>>;

/** Thrown when the bag (or vault) holds fewer pieces than asked; message = item name. */
export class NotEnough extends Error {}

/** No room in the bag. A NotEnough, so a handler that only knows NotEnough still says "Not enough room in your bag." */
export class BagFull extends NotEnough {
  constructor(
    /** Free places left. */
    readonly free = 0,
    /** Places the action needed. */
    readonly need = 1,
  ) {
    super("room in your bag");
  }
  /** What to tell the player. */
  get text() {
    return this.free > 0
      ? `Only ${this.free} free places in your bag, ${this.need} needed. Store something in the bank or at home.`
      : "Your bag is full. Sell something or store it in the bank or at home.";
  }
}

/** Places taken in the bag: every piece of every thing, plus gear that is neither worn nor on the market. */
export async function bagUsed(tx: Tx, characterId: string) {
  const [items, gear] = await Promise.all([
    tx.inventoryItem.aggregate({ where: { characterId, quantity: { gt: 0 }, item: { notIn: [...NO_PLACE] } }, _sum: { quantity: true } }),
    tx.gear.count({ where: { ownerId: characterId, equipped: false, listed: false, stored: null } }),
  ]);
  return (items._sum.quantity ?? 0) + gear;
}

/** Throws BagFull unless the bag has this many free places. */
export async function ensureRoom(tx: Tx, characterId: string, places: number) {
  if (places <= 0) return;
  const c = await tx.character.findUniqueOrThrow({ where: { id: characterId }, select: { heroClass: true, mastery: true, maxStamina: true, staminaBonus: true } });
  const free = bagSize(c) - (await bagUsed(tx, characterId));
  if (places > free) throw new BagFull(Math.max(0, free), places);
}

/** Free places in the bag (outside a transaction, for loot). */
export async function bagRoom(characterId: string) {
  const c = await db.character.findUniqueOrThrow({ where: { id: characterId }, select: { heroClass: true, mastery: true, maxStamina: true, staminaBonus: true } });
  return { free: Math.max(0, bagSize(c) - (await bagUsed(db, characterId))) };
}

/** Splits loot into what fits into the bag and what is left behind: every piece takes a place. */
export function fitLoot<T extends string>(room: { free: number }, loot: T[], gear = 0) {
  let free = room.free;
  const kept: T[] = [];
  const left: T[] = [];
  for (const item of loot) {
    if (!takesPlace(item)) kept.push(item);
    else if (free > 0) {
      kept.push(item);
      free--;
    } else left.push(item);
  }
  return { kept, left, gearFits: gear === 0 || free >= gear };
}

/** Takes items out of the bag inside a transaction, or throws NotEnough. */
export async function takeItems(tx: Tx, characterId: string, counts: Counts) {
  for (const [item, n] of Object.entries(counts)) {
    if (!n) continue;
    const taken = await tx.inventoryItem.updateMany({
      where: { characterId, item, quantity: { gte: n } },
      data: { quantity: { decrement: n } },
    });
    if (taken.count !== 1) throw new NotEnough(ITEMS[item as ItemKey].name);
  }
  await tx.inventoryItem.deleteMany({ where: { characterId, quantity: { lte: 0 } } });
}

/**
 * Puts items into the bag inside a transaction. Every piece needs a free place
 * (BagFull otherwise), unless `force` — for prizes, parcels and auction lots that arrive on their own.
 */
export async function giveItems(tx: Tx, characterId: string, counts: Counts, force = false) {
  if (!force) await ensureRoom(tx, characterId, Object.entries(counts).reduce((a, [k, n]) => a + (takesPlace(k) ? (n ?? 0) : 0), 0));
  for (const [item, n] of Object.entries(counts)) {
    if (!n) continue;
    await tx.inventoryItem.upsert({
      where: { characterId_item: { characterId, item } },
      create: { characterId, item, quantity: n },
      update: { quantity: { increment: n } },
    });
  }
}

/** Saves character fields only if nobody changed the character meanwhile. */
export async function saveCharacter(
  tx: Tx,
  character: { id: string; version: number },
  data: Parameters<Tx["character"]["updateMany"]>[0]["data"],
) {
  const updated = await tx.character.updateMany({
    where: { id: character.id, version: character.version },
    data: { ...(data as object), version: { increment: 1 } },
  });
  if (updated.count !== 1) throw new Conflict();
}

export function countsText(counts: Counts) {
  return Object.entries(counts)
    .filter(([, n]) => n)
    .map(([k, n]) => `${n} ${ITEMS[k as ItemKey].name}`)
    .join(", ");
}

/** Where an elixir or poison vial lies: "" the first-aid kit, "bank" the vault, otherwise a house id (its chest). */
export const KIT = "";
export const VAULT = "bank";

/**
 * Move `count` of one elixir stack from where it lies to `to` (another place, maybe another hero's).
 * Same elixirs pile into one stack. Throws NotEnough if the stack holds fewer.
 */
export async function moveElixir(
  tx: Tx,
  from: { id: string; place: string; characterId?: string },
  to: { characterId: string; place: string },
  count: number,
) {
  const row = await tx.elixir.findFirst({ where: { id: from.id, place: from.place, ...(from.characterId ? { characterId: from.characterId } : {}) } });
  if (!row) throw new NotEnough("that elixir");
  const taken = await tx.elixir.updateMany({ where: { id: row.id, place: from.place, quantity: { gte: count } }, data: { quantity: { decrement: count } } });
  if (taken.count !== 1) throw new NotEnough("that many");
  await tx.elixir.deleteMany({ where: { id: row.id, quantity: { lte: 0 } } });
  const stats = { life: row.life, mana: row.mana, attack: row.attack, defense: row.defense, stamina: row.stamina, poison: row.poison };
  await tx.elixir.upsert({
    where: { characterId_place_life_mana_attack_defense_stamina_poison: { characterId: to.characterId, place: to.place, ...stats } },
    create: { characterId: to.characterId, place: to.place, ...stats, quantity: count },
    update: { quantity: { increment: count } },
  });
  return row;
}
