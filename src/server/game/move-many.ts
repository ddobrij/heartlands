import "server-only";
import { bagSize, takesPlace } from "@/content/bag";
import { ITEMS, type ItemKey } from "@/content/items";
import { elixirName } from "./alchemy";
import { positiveInt } from "./city";
import { KIT, NotEnough, VAULT, bagUsed, giveItems, moveElixir, takeItems, type Counts, type Tx } from "./inventory";
import { Conflict } from "./view";

// Ticked things moved in one go between the bag and the bank vault or a house chest.

/** One ticked thing: an item key, a gear id or an elixir id, and how many of it. */
export type Wanted = { kind: "item" | "gear" | "elixir"; id: string; quantity: number };

const MAX_WANTED = 1000;
const keyOf = (w: { kind: string; id: string }) => `${w.kind}:${w.id}`;

/** The list from the request, or null when any of it makes no sense (a thing named twice too). */
export function readWanted(value: unknown): Wanted[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_WANTED) return null;
  const list: Wanted[] = [];
  const seen = new Set<string>();
  for (const v of value) {
    if (typeof v !== "object" || v === null) return null;
    const { kind, id } = v as Record<string, unknown>;
    if ((kind !== "item" && kind !== "gear" && kind !== "elixir") || typeof id !== "string") return null;
    if (kind === "item" && !Object.hasOwn(ITEMS, id)) return null;
    const quantity = kind === "gear" ? 1 : positiveInt((v as Record<string, unknown>).quantity);
    if (!quantity) return null;
    const w: Wanted = { kind, id, quantity };
    if (seen.has(keyOf(w))) return null;
    seen.add(keyOf(w));
    list.push(w);
  }
  return list;
}

/** In the order they were ticked: what moves, what finds no room, and whether some of it is no longer there. */
export function planMove(wanted: Wanted[], have: Map<string, number>, free: number, needsPlace: (w: Wanted) => boolean) {
  let room = Math.max(0, free);
  let gone = false;
  const moves: Wanted[] = [];
  const left: Wanted[] = [];
  for (const w of wanted) {
    const there = Math.min(w.quantity, have.get(keyOf(w)) ?? 0);
    if (there < w.quantity) gone = true;
    const n = needsPlace(w) ? Math.min(there, room) : there;
    if (needsPlace(w)) room -= n;
    if (n > 0) moves.push({ ...w, quantity: n });
    if (there > n) left.push({ ...w, quantity: there - n });
  }
  return { moves, left, gone };
}

const total = (list: Wanted[]) => list.reduce((n, w) => n + w.quantity, 0);

/**
 * Moves the ticked things inside a transaction the caller has already guarded (hero's version, house's version).
 * What has no room stays where it was. Any surprise on the way throws, and then nothing has moved.
 * `free`: room in the vault or chest, when things go there.
 */
export async function moveMany(tx: Tx, characterId: string, place: string, toBag: boolean, wanted: Wanted[], free = Infinity) {
  const vault = place === VAULT;
  const ids = (kind: Wanted["kind"]) => wanted.filter((w) => w.kind === kind).map((w) => w.id);
  const itemIds = ids("item");
  // The vault is the hero's own; a house chest is shared by everyone who may open it.
  const gearFrom = toBag
    ? { stored: place, ...(vault ? { ownerId: characterId } : {}) }
    : { ownerId: characterId, equipped: false, listed: false, stored: null };
  const elixirFrom = toBag ? { place, ...(vault ? { characterId } : {}) } : { place: KIT, characterId };

  const items = !itemIds.length
    ? []
    : !toBag
      ? await tx.inventoryItem.findMany({ where: { characterId, item: { in: itemIds } } })
      : vault
        ? await tx.bankItem.findMany({ where: { characterId, item: { in: itemIds } } })
        : await tx.houseItem.findMany({ where: { houseId: place, item: { in: itemIds } } });
  const gear = ids("gear").length ? await tx.gear.findMany({ where: { id: { in: ids("gear") }, ...gearFrom } }) : [];
  const elixirs = ids("elixir").length ? await tx.elixir.findMany({ where: { id: { in: ids("elixir") }, ...elixirFrom } }) : [];
  const have = new Map<string, number>([
    ...items.map((i) => [`item:${i.item}`, i.quantity] as const),
    ...gear.map((g) => [`gear:${g.id}`, 1] as const),
    ...elixirs.map((e) => [`elixir:${e.id}`, e.quantity] as const),
  ]);
  if (toBag) {
    const c = await tx.character.findUniqueOrThrow({ where: { id: characterId }, select: { heroClass: true, mastery: true, maxStamina: true, staminaBonus: true } });
    free = bagSize(c) - (await bagUsed(tx, characterId));
  }
  // The first-aid kit has no limit and arrows take no place in the bag; in a chest every piece takes one.
  const { moves, left, gone } = planMove(wanted, have, free, (w) => !toBag || w.kind === "gear" || (w.kind === "item" && takesPlace(w.id)));

  const counts: Counts = Object.fromEntries(moves.filter((w) => w.kind === "item").map((w) => [w.id, w.quantity]));
  const moved = Object.entries(counts) as [ItemKey, number][];
  if (moved.length && !toBag) {
    await takeItems(tx, characterId, counts);
    for (const [item, quantity] of moved) {
      const update = { quantity: { increment: quantity } };
      if (vault) await tx.bankItem.upsert({ where: { characterId_item: { characterId, item } }, create: { characterId, item, quantity }, update });
      else await tx.houseItem.upsert({ where: { houseId_item: { houseId: place, item } }, create: { houseId: place, item, quantity }, update });
    }
  } else if (moved.length) {
    for (const [item, quantity] of moved) {
      const data = { quantity: { decrement: quantity } };
      const taken = vault
        ? await tx.bankItem.updateMany({ where: { characterId, item, quantity: { gte: quantity } }, data })
        : await tx.houseItem.updateMany({ where: { houseId: place, item, quantity: { gte: quantity } }, data });
      if (taken.count !== 1) throw new NotEnough(ITEMS[item].name);
    }
    if (vault) await tx.bankItem.deleteMany({ where: { characterId, quantity: { lte: 0 } } });
    else await tx.houseItem.deleteMany({ where: { houseId: place, quantity: { lte: 0 } } });
    await giveItems(tx, characterId, counts);
  }

  const pieces = moves.filter((w) => w.kind === "gear").map((w) => w.id);
  if (pieces.length) {
    // Whoever takes a piece from a chest owns it now.
    const done = await tx.gear.updateMany({
      where: { id: { in: pieces }, ...gearFrom },
      data: toBag ? { stored: null, ownerId: characterId, equipped: false } : { stored: place },
    });
    if (done.count !== pieces.length) throw new Conflict();
  }
  for (const w of moves)
    if (w.kind === "elixir")
      await moveElixir(tx, { id: w.id, place: toBag ? place : KIT, ...(toBag && !vault ? {} : { characterId }) }, { characterId, place: toBag ? KIT : place }, w.quantity);

  const names = new Map<string, string>([
    ...gear.map((g) => [`gear:${g.id}`, g.name] as const),
    ...elixirs.map((e) => [`elixir:${e.id}`, elixirName(e)] as const),
  ]);
  const text = (list: Wanted[]) => list.map((w) => `${w.quantity} ${w.kind === "item" ? ITEMS[w.id as ItemKey].name : names.get(keyOf(w))}`).join(", ");
  return { moved: total(moves), left: total(left), leftText: left.length <= 3 ? text(left) : null, movedText: moves.length <= 3 ? text(moves) : null, gone };
}

/** What the player reads after the move. */
export function moveLog(r: Awaited<ReturnType<typeof moveMany>>, place: string, toBag: boolean) {
  const vault = place === VAULT;
  const what = r.movedText ?? `${r.moved} things`;
  const log: string[] = [];
  if (r.moved > 0) log.push(toBag ? `You take from the ${vault ? "vault" : "chest"}: ${what}.` : `You put into the ${vault ? "vault" : "chest"}: ${what}.`);
  if (r.left > 0) log.push(`${toBag ? "No room in the bag for" : "No room in the chest for"}: ${r.leftText ?? `${r.left} things`}.`);
  if (r.gone) log.push("Some of it is no longer there.");
  return log;
}
