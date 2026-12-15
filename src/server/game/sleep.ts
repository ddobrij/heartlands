import "server-only";
import { placeKey } from "@/content/place";
import { db } from "@/server/db/client";

/**
 * Deep Sleep on the map: is this hero asleep now? They sleep until asleepUntil,
 * and only while the one who put them to sleep stays on the same place.
 */
export async function sleepingNow(c: { asleepUntil: Date | null; asleepBy: string | null; asleepPlace: string | null }, now: Date) {
  if (!c.asleepUntil || c.asleepUntil <= now || !c.asleepBy) return null;
  const caster = await db.character.findUnique({ where: { id: c.asleepBy }, select: { name: true, inCity: true, city: true, x: true, y: true, insideMine: true } });
  if (!caster || placeKey(caster) !== c.asleepPlace) return null;
  return { by: caster.name, left: Math.ceil((c.asleepUntil.getTime() - now.getTime()) / 1000) };
}

/** Wake a hero (a weapon blow landed). */
export const AWAKE = { asleepUntil: null, asleepBy: null, asleepPlace: null };

/** What a sleeping hero may still do: talk and read. */
const FREE = ["/api/chat", "/api/mail", "/api/contacts", "/api/forum", "/api/character", "/api/tutorial"];
export function freeWhileAsleep(path: string, body: Record<string, unknown>) {
  return FREE.some((p) => path === p || path.startsWith(`${p}/`)) || (path === "/api/place" && body.action === "say");
}
