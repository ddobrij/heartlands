import { db } from "@/server/db/client";
import { isAvatar } from "@/content/avatars";
import { isSameOrigin, jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { loadView } from "@/server/game/view";

// POST /api/character/avatar — { avatar }: pick a portrait from the free set.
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
  if (!isAvatar(body.avatar)) return jsonError("Pick one of the portraits.", 400);
  const character = await db.character.findUnique({ where: { playerId: player.id }, select: { id: true } });
  if (!character) return jsonError("Create a character first.", 404);
  await db.character.update({ where: { id: character.id }, data: { avatar: body.avatar, version: { increment: 1 } } });
  return Response.json({ character: await loadView(character.id) });
}
