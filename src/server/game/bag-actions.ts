import "server-only";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { isItemKey, ITEMS } from "@/content/items";
import { loadAction } from "./load";
import { syncLife } from "./equipment";
import { GEAR, GEAR_KINDS } from "@/content/smithing";
import { isGearKind } from "./smithing";
import { dualWields } from "@/content/classes";

/** A bow or a staff takes the weapon slot. */
const slotOf = (kind: string) => (isGearKind(kind) ? GEAR[kind].slot : kind);
const kindsInSlot = (kind: string) => GEAR_KINDS.filter((k) => GEAR[k].slot === slotOf(kind));

/** Put a piece on: in its own slot, or (offhand) a weapon in the shield's place. A shield and a second weapon push each other off. */
export function wearOps(ownerId: string, piece: { id: string; kind: string }, offhand = false) {
  const off = { ownerId, equipped: true, offhand: true };
  if (offhand)
    return [
      db.gear.updateMany({ where: { OR: [{ ownerId, kind: { in: kindsInSlot("shield") }, equipped: true }, off] }, data: { equipped: false, offhand: false } }),
      db.gear.update({ where: { id: piece.id }, data: { equipped: true, offhand: true } }),
    ];
  const pushed = slotOf(piece.kind) === "shield" ? [off] : [];
  return [
    db.gear.updateMany({ where: { OR: [{ ownerId, kind: { in: kindsInSlot(piece.kind) }, equipped: true, offhand: false }, ...pushed] }, data: { equipped: false, offhand: false } }),
    db.gear.update({ where: { id: piece.id }, data: { equipped: true, offhand: false } }),
  ];
}

/** Why this piece may not go into the second hand (or null). */
export function offhandRefusal(mastery: string | null, kind: string) {
  if (!dualWields(mastery)) return "Only Pitfighters and Nightblades fight with a blade in each hand.";
  if (kind !== "weapon") return "Only a weapon goes into the second hand.";
  return null;
}
import { loadView } from "./view";
import { progressTutorial } from "./tutorial-progress";

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 200) : []);

/**
 * POST /api/bag — act on many things at once.
 * { action: "wear" | "offhand" | "takeoff" | "drop", items: ItemKey[], gear: gearId[] }
 */
export async function bagAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("Not in the middle of a fight!", 400);
  const itemKeys = strings(body.items).filter(isItemKey);
  const gearIds = strings(body.gear);
  if (itemKeys.length === 0 && gearIds.length === 0) return jsonError("Nothing is selected.", 400);
  const pieces = await db.gear.findMany({ where: { id: { in: gearIds }, ownerId: character.id, stored: null } });
  const log: string[] = [];

  if (body.action === "wear") {
    if (pieces.length === 0) return jsonError("Only gear can be worn.", 400);
    const worn = new Set<string>();
    for (const p of pieces) {
      if (p.listed) log.push(`${p.name}: on sale at the market.`);
      else if (p.level > character.level) log.push(`${p.name}: from level ${p.level}.`);
      else if (p.durability <= 0) log.push(`${p.name}: broken, repair it first.`);
      else if (worn.has(slotOf(p.kind))) log.push(`${p.name}: you already put on another ${slotOf(p.kind)} now.`);
      else {
        worn.add(slotOf(p.kind));
        await db.$transaction(wearOps(character.id, p));
        log.push(`You put on the ${p.name}.`);
      }
    }
    if (worn.size > 0) log.push(...(await progressTutorial(character.id, "wear")));
  } else if (body.action === "offhand") {
    const p = pieces[0];
    if (!p || pieces.length !== 1) return jsonError("Which weapon?", 400);
    const why = offhandRefusal(character.mastery, p.kind);
    if (why) return jsonError(why, 400);
    if (p.listed) return jsonError("It is on sale at the market. Take it back first.", 400);
    if (p.level > character.level) return jsonError(`You can wear it from level ${p.level}.`, 400);
    if (p.durability <= 0) return jsonError("It is broken. Repair it at the forge first.", 400);
    await db.$transaction(wearOps(character.id, p, true));
    log.push(`You take the ${p.name} in your second hand.`);
  } else if (body.action === "takeoff") {
    const on = pieces.filter((p) => p.equipped);
    if (on.length === 0) return jsonError("None of it is worn.", 400);
    await db.gear.updateMany({ where: { id: { in: on.map((p) => p.id) } }, data: { equipped: false, offhand: false } });
    log.push(...on.map((p) => `You take off the ${p.name}.`));
  } else if (body.action === "drop") {
    const loose = pieces.filter((p) => !p.equipped && !p.listed);
    for (const p of pieces) {
      if (p.equipped) log.push(`${p.name}: take it off first.`);
      else if (p.listed) log.push(`${p.name}: on sale at the market.`);
    }
    await db.$transaction(async (tx) => {
      if (loose.length) await tx.gear.deleteMany({ where: { id: { in: loose.map((p) => p.id) }, ownerId: character.id, equipped: false, listed: false } });
      if (itemKeys.length) await tx.inventoryItem.deleteMany({ where: { characterId: character.id, item: { in: itemKeys } } });
    });
    const names = [...loose.map((p) => p.name), ...itemKeys.map((k) => ITEMS[k].name)];
    if (names.length) log.unshift(`You throw away: ${names.join(", ")}.`);
  } else {
    return jsonError("Unknown action.", 400);
  }
  if (body.action === "wear" || body.action === "offhand" || body.action === "takeoff") await db.$transaction((tx) => syncLife(tx, character.id));
  return Response.json({ character: await loadView(character.id), log });
}
