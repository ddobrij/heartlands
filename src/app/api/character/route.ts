import { db } from "@/server/db/client";
import { isSameOrigin, jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { checkCharacterName, isAlignment, startingStats } from "@/server/game/character";
import { characterView } from "@/server/game/character-view";
import { loadView } from "@/server/game/view";
import { runDueTournaments } from "@/server/game/tournament";

// GET /api/character — the logged-in player's character (or null).
export async function GET() {
  const player = await getCurrentPlayer();
  if (!player) return jsonError("not logged in", 401);

  // Tournaments run on the first request after their start time.
  await runDueTournaments();
  const character = await db.character.findUnique({ where: { playerId: player.id }, select: { id: true } });
  return Response.json({ character: character ? await loadView(character.id) : null });
}

// POST /api/character — create a character: { name, alignment }.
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

  const name = checkCharacterName(body.name);
  if (!name.ok) return jsonError(name.reason, 400);
  if (!isAlignment(body.alignment)) return jsonError("Choose an alignment.", 400);

  try {
    const character = await db.character.create({
      data: {
        playerId: player.id,
        name: name.name,
        nameKey: name.nameKey,
        alignment: body.alignment,
        ...startingStats(),
      },
    });
    return Response.json({ character: characterView(character) }, { status: 201 });
  } catch (error) {
    // Unique rule broken: this player already has a character, or the name is taken.
    if ((error as { code?: string }).code === "P2002") {
      const existing = await db.character.findUnique({ where: { playerId: player.id } });
      return jsonError(existing ? "You already have a character." : "This name is taken.", 409);
    }
    throw error;
  }
}
