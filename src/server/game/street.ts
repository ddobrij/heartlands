import "server-only";
import { COMBAT, MONSTERS } from "@/content/monsters";
import type { db } from "@/server/db/client";
import { cityAnimals } from "./world";

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
type Reader = Pick<typeof db, "cityAnimal">;

/** Thrown when the animal is already dead or someone else is fighting it. */
export class Gone extends Error {}

/** Animals standing on this tile right now (shared by all players). */
export async function streetAnimals(reader: Reader, x: number, y: number, now: Date) {
  const all = cityAnimals(x, y);
  if (all.length === 0) return { animals: [], nextInSeconds: null as number | null };
  const states = await reader.cityAnimal.findMany({ where: { x, y } });
  const away = new Map(states.filter((s) => s.respawnAt > now).map((s) => [s.slot, s.respawnAt]));
  const animals = all
    .map((key, slot) => ({ slot, key, name: MONSTERS[key].name, level: MONSTERS[key].level, hp: MONSTERS[key].hp }))
    .filter((a) => !away.has(a.slot));
  const next = [...away.values()].sort((a, b) => a.getTime() - b.getTime())[0];
  return {
    animals,
    nextInSeconds: next ? Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 1000)) : null,
  };
}

/** Takes the animal off the street (inside a transaction), or throws Gone. */
export async function takeAnimal(tx: Tx, x: number, y: number, slot: number, now: Date, until: Date) {
  const freed = await tx.cityAnimal.updateMany({
    where: { x, y, slot, respawnAt: { lte: now } },
    data: { respawnAt: until },
  });
  if (freed.count === 1) return;
  const existing = await tx.cityAnimal.findUnique({ where: { x_y_slot: { x, y, slot } } });
  if (existing) throw new Gone();
  await tx.cityAnimal.create({ data: { x, y, slot, respawnAt: until } });
}

/** After a fight: dead animals come back later, survivors go back now. */
export async function releaseAnimal(tx: Tx, x: number, y: number, slot: number, killed: boolean, now: Date) {
  const respawnAt = killed ? new Date(now.getTime() + COMBAT.cityRespawnSeconds * 1000) : now;
  await tx.cityAnimal.updateMany({ where: { x, y, slot }, data: { respawnAt } });
}
