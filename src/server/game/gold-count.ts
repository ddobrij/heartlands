import "server-only";
import { after } from "next/server";
import { guildDay } from "@/content/guild";
import { db } from "@/server/db/client";

/**
 * Where gold went: "earned" = the game made it, "spent" = the game took it, "passed" = from hero to hero.
 * Moving your own gold (bank, taking from the clan treasury) and gold held for a while (auction bids, tournament fees
 * before the start) is not counted: a bid counts when the lot is sold, a fee when the tournament is fought.
 */
export type GoldKind = "earned" | "spent" | "passed";
export type GoldMove = [kind: GoldKind, source: string, gold: number];

/** One line per kind and source: at most one database row each, nothing for zero gold. */
export function sumMoves(moves: GoldMove[]): GoldMove[] {
  const sums = new Map<string, GoldMove>();
  for (const [kind, source, gold] of moves) {
    if (!(gold > 0)) continue;
    const key = `${kind}:${source}`;
    sums.set(key, [kind, source, (sums.get(key)?.[2] ?? 0) + gold]);
  }
  return [...sums.values()];
}

/**
 * Adds to the day's gold count (GoldDay, days by UTC). Call it as the last thing of an action that worked.
 * It is written after the answer has gone out and outside the action's transaction: the player never waits for it,
 * and if it fails, only the count is short.
 */
export function countGold(...moves: GoldMove[]) {
  try {
    const sums = sumMoves(moves);
    if (sums.length === 0) return;
    const day = guildDay(new Date());
    after(async () => {
      for (const [kind, source, gold] of sums) {
        try {
          await db.goldDay.upsert({
            where: { day_kind_source: { day, kind, source } },
            create: { day, kind, source, gold, times: 1 },
            update: { gold: { increment: gold }, times: { increment: 1 } },
          });
        } catch (err) {
          console.error("gold count", kind, source, gold, err);
        }
      }
    });
  } catch (err) {
    console.error("gold count", err);
  }
}
