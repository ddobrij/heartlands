import "server-only";
import { castleLuck, isCastleKey } from "@/content/castles";
import { db } from "@/server/db/client";
import type { Rng } from "./combat";
import { luckyRng } from "./lucky-dice";

export { luckyRng };

/** Luck of a clan's members: the sum of the levels of the castles it holds. */
export async function clanLuck(clanId: string | null | undefined): Promise<number> {
  if (!clanId) return 0;
  const rows = await db.castle.findMany({ where: { ownerClanId: clanId }, select: { key: true } });
  return rows.reduce((sum, r) => sum + (isCastleKey(r.key) ? castleLuck(r.key) : 0), 0);
}

export async function luckyRngFor(c: { clanId: string | null }): Promise<Rng> {
  return luckyRng(await clanLuck(c.clanId));
}
