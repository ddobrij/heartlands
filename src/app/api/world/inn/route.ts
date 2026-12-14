import { INN_PER_DAY, INN_PRICE, innLeft } from "@/content/world";
import { atBuilding } from "@/server/game/world";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { loadView } from "@/server/game/view";
import { loadAction } from "@/server/game/load";

// POST /api/world/inn — full rest at the inn: health, mana and stamina.
export async function POST(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;

  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "inn")) {
    return jsonError("You are not at the inn.", 400);
  }
  if (character.gold < INN_PRICE) {
    return jsonError(`A room costs ${INN_PRICE} gold. You have ${character.gold}.`, 400);
  }

  const now = new Date();
  const inn = innLeft(character.innRests, now);
  if (inn.left === 0) {
    const hours = Math.ceil((inn.nextAt!.getTime() - now.getTime()) / 3600_000);
    return jsonError(`The innkeeper shakes her head: no more than ${INN_PER_DAY} nights a day. Come back in ${hours} h.`, 400);
  }
  const updated = await db.character.updateMany({
    where: { id: character.id, version: character.version, gold: { gte: INN_PRICE } },
    data: {
      innRests: [...inn.recent, now],
      gold: { decrement: INN_PRICE },
      hp: character.maxHp,
      hpUpdatedAt: now,
      mana: character.maxMana,
      stamina: character.maxStamina,
      staminaUpdatedAt: now,
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) return jsonError("Please try again.", 409);

  return Response.json({ character: await loadView(character.id, now) });
}
