import "server-only";
import { db } from "@/server/db/client";
import { isSameOrigin, jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { allowAction } from "./rate-limit";
import { freeWhileAsleep, sleepingNow } from "./sleep";

/**
 * Common start of every game action (POST): same-site check, logged in,
 * has a character, JSON body. Returns either an error Response or the data.
 */
export async function loadAction(request: Request) {
  if (!isSameOrigin(request)) return { error: jsonError("forbidden", 403) };
  const player = await getCurrentPlayer();
  if (!player) return { error: jsonError("not logged in", 401) };
  if (!allowAction(player.id)) return { error: jsonError("Slow down a little.", 429) };

  let body: Record<string, unknown> = {};
  const text = await request.text();
  if (text) {
    try {
      body = JSON.parse(text) ?? {};
    } catch {
      return { error: jsonError("bad request", 400) };
    }
  }

  const character = await db.character.findUnique({
    where: { playerId: player.id },
    include: { fight: true, gear: { where: { stored: null } } },
  });
  if (!character) return { error: jsonError("Create a character first.", 404) };
  // Deep Sleep: a sleeping hero may only talk and read.
  if (character.asleepUntil && !freeWhileAsleep(new URL(request.url).pathname, body)) {
    const sleep = await sleepingNow(character, new Date());
    if (sleep) return { error: jsonError(`You are fast asleep (Deep Sleep). You wake in ${sleep.left} s, or when ${sleep.by} strikes you or leaves.`, 400) };
  }
  return { player, character, body };
}
