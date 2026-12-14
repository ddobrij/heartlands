import "server-only";
import { db } from "@/server/db/client";
import { ITEMS, type ItemKey } from "@/content/items";
import { bagSize } from "@/content/bag";
import { Conflict } from "./view";

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
export type Counts = Partial<Record<ItemKey, number>>;

/** Thrown when the bag (or vault) holds fewer pieces than asked; message = item name. */
export class NotEnough extends Error {}

/** No free place in the bag. A NotEnough, so every handler already says "Not enough room in your bag." */
export class BagFull extends NotEnough {
  constructor() {
    super("room in your bag");
  }
}

/** Places taken in the bag: stacks of things plus gear that is neither worn nor on the market. */
export async function bagUsed(tx: Tx, characterId: string) {
  const [stacks, gear] = await Promise.all([
    tx.inventoryItem.count({ where: { characterId, quantity: { gt: 0 } } }),
    tx.gear.count({ where: { ownerId: characterId, equipped: false, listed: false, stored: null } }),
  ]);
  return stacks + gear;
}

/** Throws BagFull unless the bag has this many free places. */
export async function ensureRoom(tx: Tx, characterId: string, places: number) {
  if (places <= 0) return;
  const c = await tx.character.findUniqueOrThrow({ where: { id: characterId }, select: { heroClass: true, mastery: true } });
  if ((await bagUsed(tx, characterId)) + places > bagSize(c)) throw new BagFull();
}

/** Free places in the bag and the stacks already there (outside a transaction, for loot). */
export async function bagRoom(characterId: string) {
  const c = await db.character.findUniqueOrThrow({ where: { id: characterId }, select: { heroClass: true, mastery: true } });
  const stacks = await db.inventoryItem.findMany({ where: { characterId, quantity: { gt: 0 } }, select: { item: true } });
  return { free: bagSize(c) - (await bagUsed(db, characterId)), stacks: new Set(stacks.map((s) => s.item)) };
}

/** Splits loot into what fits into the bag and what is left behind. */
export function fitLoot<T extends string>(room: { free: number; stacks: Set<string> }, loot: T[], gear = 0) {
  let free = room.free;
  const kept: T[] = [];
  const left: T[] = [];
  const seen = new Set(room.stacks);
  for (const item of loot) {
    if (seen.has(item)) kept.push(item);
    else if (free > 0) {
      kept.push(item);
      seen.add(item);
      free--;
    } else left.push(item);
  }
  return { kept, left, gearFits: gear === 0 || free >= gear };
}

/** How many of these things would start a new stack. */
export async function newStacks(tx: Tx, characterId: string, items: string[]) {
  if (items.length === 0) return 0;
  const have = await tx.inventoryItem.count({ where: { characterId, item: { in: items }, quantity: { gt: 0 } } });
  return items.length - have;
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
 * Puts items into the bag inside a transaction. A new stack needs a free place
 * (BagFull otherwise), unless `force` — for prizes, parcels and auction lots that arrive on their own.
 */
export async function giveItems(tx: Tx, characterId: string, counts: Counts, force = false) {
  if (!force) {
    const keys = Object.entries(counts).filter(([, n]) => n).map(([k]) => k);
    await ensureRoom(tx, characterId, await newStacks(tx, characterId, keys));
  }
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
