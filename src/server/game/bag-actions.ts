import "server-only";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { isItemKey, ITEMS } from "@/content/items";
import { loadAction } from "./load";
import { syncLife } from "./equipment";
import { GEAR, GEAR_KINDS } from "@/content/smithing";
import { isGearKind } from "./smithing";

/** A bow or a staff takes the weapon slot. */
const slotOf = (kind: string) => (isGearKind(kind) ? GEAR[kind].slot : kind);
const kindsInSlot = (kind: string) => GEAR_KINDS.filter((k) => GEAR[k].slot === slotOf(kind));
import { loadView } from "./view";
import { progressTutorial } from "./tutorial-progress";

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 200) : []);

/**
 * POST /api/bag — act on many things at once.
 * { action: "wear" | "takeoff" | "drop", items: ItemKey[], gear: gearId[] }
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
        await db.$transaction([
          db.gear.updateMany({ where: { ownerId: character.id, kind: { in: kindsInSlot(p.kind) }, equipped: true }, data: { equipped: false } }),
          db.gear.update({ where: { id: p.id }, data: { equipped: true } }),
        ]);
        log.push(`You put on the ${p.name}.`);
      }
    }
    if (worn.size > 0) log.push(...(await progressTutorial(character.id, "wear")));
  } else if (body.action === "takeoff") {
    const on = pieces.filter((p) => p.equipped);
    if (on.length === 0) return jsonError("None of it is worn.", 400);
    await db.gear.updateMany({ where: { id: { in: on.map((p) => p.id) } }, data: { equipped: false } });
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
  if (body.action === "wear" || body.action === "takeoff") await db.$transaction((tx) => syncLife(tx, character.id));
  return Response.json({ character: await loadView(character.id), log });
}
