import "server-only";
import { castleLuck, isCastleKey } from "@/content/castles";
import { db } from "@/server/db/client";
import type { Rng } from "./combat";
import { luckyRng, luckyTries } from "./lucky-dice";
import { wornSkill } from "./smithing";

export { luckyRng, luckyTries };

/** Luck of a clan's members: the sum of the levels of the castles it holds. */
export async function clanLuck(clanId: string | null | undefined): Promise<number> {
  if (!clanId) return 0;
  const rows = await db.castle.findMany({ where: { ownerClanId: clanId }, select: { key: true } });
  return rows.reduce((sum, r) => sum + (isCastleKey(r.key) ? castleLuck(r.key) : 0), 0);
}

type Lucky = { clanId: string | null } & Partial<Parameters<typeof wornSkill>[0]>;

/** Luck of the hero: their clan's castles plus Luck from everything worn. */
const heroLuck = async (c: Lucky) => wornSkill(c, await clanLuck(c.clanId), "luck");

/** Dice for one try: luck is added to the first roll. */
export const luckyRngFor = async (c: Lucky): Promise<Rng> => luckyRng(await heroLuck(c));

/** Dice for several tries in one action: luck is added to each of them. */
export const luckyTriesFor = async (c: Lucky) => luckyTries(await heroLuck(c));
