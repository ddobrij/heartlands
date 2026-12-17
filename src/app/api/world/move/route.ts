import { ARENA } from "@/content/arena";
import { MONSTERS } from "@/content/monsters";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { rollEncounter } from "@/server/game/combat";
import { gearBonus } from "@/server/game/smithing";
import { loadAction } from "@/server/game/load";
import { serverRng } from "@/server/game/rng";
import { Conflict, loadView } from "@/server/game/view";
import { isDirection, step } from "@/server/game/world";

// POST /api/world/move — one step: { direction: "n" | "ne" | "e" | ... }.
export async function POST(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;

  if (character.fight) return jsonError("You are in a fight! Attack or run.", 400);
  if (character.insideMine) return jsonError("You are inside the mine. Leave it first.", 400);
  if (character.ringX != null && !character.inCity && character.x === ARENA.x && character.y === ARENA.y)
    return jsonError("Leave the field of the Proving Grounds first.", 400);
  if (!isDirection(body.direction)) return jsonError("Unknown direction.", 400);

  const now = new Date();
  const result = step(character, body.direction, now);
  if (!result.ok) return jsonError(result.reason, 400);

  // On the world map a monster may jump at you.
  const back = character.prevX === result.x && character.prevY === result.y;
  // Worn things (Ring of Fair Balance) make the Hunting skill count some % higher.
  const hunting = Math.round(character.hunting * (1 + gearBonus(character.gear, 1, character).hunting / 100));
  const monster = character.inCity ? null : rollEncounter(result.x, result.y, serverRng, back, hunting);

  try {
    await db.$transaction(async (tx) => {
      // Save only if nothing changed since we read the character.
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: {
          x: result.x,
          y: result.y,
          prevX: character.x,
          prevY: character.y,
          ringX: null,
          ringY: null,
          stamina: result.stamina,
          staminaUpdatedAt: result.staminaUpdatedAt,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new Conflict();
      if (monster) {
        await tx.fight.create({
          data: { characterId: character.id, monster, monsterHp: MONSTERS[monster].hp },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }

  const log = monster ? [`A ${MONSTERS[monster].name} jumps at you!`] : [];
  return Response.json({ character: await loadView(character.id, now), log });
}
