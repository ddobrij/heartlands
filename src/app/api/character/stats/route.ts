import { db } from "@/server/db/client";
import { isSameOrigin, jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { applyStatPoints } from "@/server/game/character";
import { loadView } from "@/server/game/view";

// POST /api/character/stats — spend stat points: { allocation: { hp: 2, strength: 3 } }.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);
  const player = await getCurrentPlayer();
  if (!player) return jsonError("not logged in", 401);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) ?? {};
  } catch {
    return jsonError("bad request", 400);
  }

  const character = await db.character.findUnique({ where: { playerId: player.id } });
  if (!character) return jsonError("Create a character first.", 404);

  const result = applyStatPoints(character.statPoints, body.allocation);
  if (!result.ok) return jsonError(result.reason, 400);

  const increments = Object.fromEntries(
    Object.entries(result.increments).map(([field, amount]) => [field, { increment: amount }]),
  );

  // Only apply if nothing changed since we read the character (version check).
  // Two quick clicks cannot spend the same points twice.
  const updated = await db.character.updateMany({
    where: {
      id: character.id,
      version: character.version,
      statPoints: { gte: result.spent },
    },
    data: {
      ...increments,
      statPoints: { decrement: result.spent },
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) return jsonError("Please try again.", 409);

  return Response.json({ character: await loadView(character.id) });
}
