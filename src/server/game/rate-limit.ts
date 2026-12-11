// A light guard against scripts hammering the game: each player may send
// only so many actions in a short window. Kept in memory of one server
// instance, so it is a speed bump, not a wall; the game rules (cooldowns,
// version checks) still do the real protecting.

const WINDOW_MS = 5_000;
const MAX_ACTIONS = 15;
const seen = new Map<string, number[]>();

/** True if this player may act now (and counts the action). */
export function allowAction(playerId: string, now = Date.now()) {
  const recent = (seen.get(playerId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ACTIONS) {
    seen.set(playerId, recent);
    return false;
  }
  recent.push(now);
  seen.set(playerId, recent);
  if (seen.size > 10_000) {
    for (const [id, times] of seen) if (times.every((t) => now - t >= WINDOW_MS)) seen.delete(id);
  }
  return true;
}
