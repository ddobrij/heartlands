import "server-only";
import { cityLockLeft } from "@/content/place";
import { progressTutorial } from "./tutorial-progress";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { loadAction } from "./load";
import { loadView } from "./view";
import { CAPITAL, CITY_DEFS, STAMINA_REGEN_SECONDS, TELEPORT_STAMINA, isCityKey } from "@/content/world";
import { CITY_GATE, atBuilding, cityOf, worldTile } from "./world";
import { regenSettle } from "./regen";
import { CASTLES, CASTLE_TRAVEL_STAMINA, isCastleKey } from "@/content/castles";
import { TREASURE_MAP, TREASURE_MAPS } from "@/content/treasure";
import { treasureMapTile } from "./treasure";
import { serverRng } from "./rng";
import { formatCoords } from "./world";
import { Conflict } from "./view";

const ACTIONS = ["leave_city", "enter_city", "enter_mine", "leave_mine"] as const;
type PlaceAction = (typeof ACTIONS)[number];

/**
 * POST /api/world/place — { action }: leave or enter the city (at the gate /
 * at the capital's world tile), go into or out of a mine. Free, no stamina.
 */
export async function changePlace(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  const action = body.action as PlaceAction;
  if (!ACTIONS.includes(action)) return jsonError("Unknown action.", 400);
  if (character.insideMine && action !== "leave_mine") return jsonError("Leave the mine first.", 400);

  let data: { inCity?: boolean; x?: number; y?: number; insideMine?: string | null; city?: string };
  let log: string;
  const here = character.inCity ? null : worldTile(character.x, character.y);

  if (action === "leave_city") {
    if (!character.inCity || character.x !== CITY_GATE.x || character.y !== CITY_GATE.y) {
      return jsonError("Go to the City Gate first.", 400);
    }
    const locked = cityLockLeft(character.cityLockUntil, new Date());
    if (locked > 0) return jsonError(`After your defeat the guards keep you in the city: ${Math.ceil(locked / 60)} min more.`, 400);
    const city = CITY_DEFS[cityOf(character)];
    data = { inCity: false, x: city.x, y: city.y };
    log = "You walk out through the gate. The wide world lies ahead.";
  } else if (action === "enter_city") {
    if (!here?.city) return jsonError("There is no city gate here.", 400);
    data = { inCity: true, city: here.city, ...CITY_GATE };
    log = `The guards nod and let you into ${CITY_DEFS[here.city].name}.`;
  } else if (action === "enter_mine") {
    if (character.insideMine) return jsonError("You are already inside.", 400);
    if (!here?.mine) return jsonError("There is no mine here.", 400);
    data = { insideMine: here.mine };
    log = `You climb down into the ${here.title}.`;
  } else {
    if (!character.insideMine) return jsonError("You are not inside a mine.", 400);
    data = { insideMine: null };
    log = "You climb back out into the daylight.";
  }
  const updated = await db.character.updateMany({
    where: { id: character.id, version: character.version },
    data: { ...data, version: { increment: 1 } },
  });
  if (updated.count !== 1) return jsonError("Too fast — try again.", 409);
  const extra = action === "leave_city" ? await progressTutorial(character.id, "leave_city") : [];
  return Response.json({ character: await loadView(character.id), log: [log, ...extra] });
}

/** POST /api/cartographer — { city }: buy a travel map at the cartographer. */
export async function buyMap(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "cartographer")) return jsonError("Go to the Cartographer first.", 400);
  if (!isCityKey(body.city) || body.city === CAPITAL) return jsonError("Which city's map?", 400);
  const city = CITY_DEFS[body.city];
  if (character.travelMaps.includes(body.city)) return jsonError(`You already have the map of ${city.name}.`, 400);
  if (character.gold < city.mapPrice) return jsonError(`The map costs ${city.mapPrice} gold. You have ${character.gold}.`, 400);
  const updated = await db.character.updateMany({
    where: { id: character.id, version: character.version, gold: { gte: city.mapPrice } },
    data: { gold: { decrement: city.mapPrice }, travelMaps: { push: body.city }, version: { increment: 1 } },
  });
  if (updated.count !== 1) return jsonError("Too fast — try again.", 409);
  return Response.json({ character: await loadView(character.id), log: [`You buy the map of ${city.name}. Now you can travel there.`] });
}

class SoldOut extends Error {}

/**
 * POST /api/treasure-map — buy this city's treasure map. One map per city: after a sale the
 * next one comes at a random moment within a day. Only the buyer can dig the treasure up.
 */
export async function buyTreasureMap(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "cartographer")) return jsonError("Go to the Cartographer first.", 400);
  const city = cityOf(character);
  const { price } = TREASURE_MAPS[city];
  if (character.gold < price) return jsonError(`The treasure map costs ${price} gold. You have ${character.gold}.`, 400);
  const tile = treasureMapTile(city, serverRng, (x, y) => {
    const t = worldTile(x, y);
    return !t.safe && !t.river;
  });
  if (!tile) return jsonError("The cartographer has no treasure map today.", 400);
  const now = new Date();
  const nextAt = new Date(now.getTime() + serverRng.int(60, TREASURE_MAP.restockHours * 3600) * 1000);
  try {
    await db.$transaction(async (tx) => {
      // Take the one map off the counter; a second buyer at the same moment finds it gone.
      const stall = await tx.treasureStall.findUnique({ where: { city } });
      if (stall) {
        const taken = await tx.treasureStall.updateMany({ where: { city, readyAt: { lte: now } }, data: { readyAt: nextAt } });
        if (taken.count !== 1) throw new SoldOut();
      } else {
        await tx.treasureStall.create({ data: { city, readyAt: nextAt } });
      }
      const paid = await tx.character.updateMany({
        where: { id: character.id, version: character.version, gold: { gte: price } },
        data: { gold: { decrement: price }, version: { increment: 1 } },
      });
      if (paid.count !== 1) throw new Conflict();
      await tx.treasureMap.deleteMany({ where: { expiresAt: { lt: now } } });
      await tx.treasureMap.create({
        data: { characterId: character.id, city, x: tile.x, y: tile.y, expiresAt: new Date(now.getTime() + TREASURE_MAP.days * 86_400_000) },
      });
    });
  } catch (err) {
    if (err instanceof SoldOut || (err as { code?: string }).code === "P2002") {
      return jsonError("Someone has already bought today's treasure map. A new one comes within a day.", 400);
    }
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({
    character: await loadView(character.id, now),
    log: [`You buy a treasure map. A cross marks [${formatCoords(tile.x, tile.y)}]. Only you can dig it up, within ${TREASURE_MAP.days} days.`],
  });
}

/** POST /api/world/teleport — { city }: travel by map to a city's gate; { castle }: to a castle your clan holds. */
export async function teleport(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (character.insideMine) return jsonError("Climb out of the mine first.", 400);
  if (body.castle !== undefined) return toCastle(character, body.castle);
  if (!isCityKey(body.city)) return jsonError("Where to?", 400);
  if (body.city !== CAPITAL && !character.travelMaps.includes(body.city)) {
    return jsonError("You need that city's map. The Cartographer sells them.", 400);
  }
  const now = new Date();
  const stamina = regenSettle(
    { value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt },
    now,
    STAMINA_REGEN_SECONDS,
  );
  if (stamina.value < TELEPORT_STAMINA) return jsonError(`Travel takes ${TELEPORT_STAMINA} stamina. Eat, drink or rest at the inn.`, 400);
  const updated = await db.character.updateMany({
    where: { id: character.id, version: character.version },
    data: {
      inCity: true,
      city: body.city,
      ...CITY_GATE,
      stamina: stamina.value - TELEPORT_STAMINA,
      staminaUpdatedAt: stamina.updatedAt,
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) return jsonError("Too fast — try again.", 409);
  return Response.json({
    character: await loadView(character.id, now),
    log: [`You unfold the map, and the road folds with it. You stand at the gate of ${CITY_DEFS[body.city].name}.`],
  });
}

type Loaded = Exclude<Awaited<ReturnType<typeof loadAction>>, { error: Response }>;

/** Step to the gate of a castle your clan holds (its tile in the wide world). */
async function toCastle(character: Loaded["character"], key: unknown) {
  if (!isCastleKey(key)) return jsonError("Which castle?", 400);
  const castle = CASTLES[key];
  if (!character.clanId) return jsonError("Only clan members travel to their clan's castle.", 400);
  const row = await db.castle.findUnique({ where: { key }, select: { ownerClanId: true } });
  if (!row || row.ownerClanId !== character.clanId) return jsonError(`Your clan does not hold ${castle.name}.`, 400);
  const now = new Date();
  if (character.inCity) {
    const locked = cityLockLeft(character.cityLockUntil, now);
    if (locked > 0) return jsonError(`After your defeat the guards keep you in the city: ${Math.ceil(locked / 60)} min more.`, 400);
  }
  const stamina = regenSettle(
    { value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt },
    now,
    STAMINA_REGEN_SECONDS,
  );
  if (stamina.value < CASTLE_TRAVEL_STAMINA) return jsonError(`Travel takes ${CASTLE_TRAVEL_STAMINA} stamina. Eat, drink or rest at the inn.`, 400);
  const updated = await db.character.updateMany({
    where: { id: character.id, version: character.version },
    data: {
      inCity: false,
      x: castle.x,
      y: castle.y,
      stamina: stamina.value - CASTLE_TRAVEL_STAMINA,
      staminaUpdatedAt: stamina.updatedAt,
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) return jsonError("Too fast — try again.", 409);
  return Response.json({
    character: await loadView(character.id, now),
    log: [`The clan banner calls you home. You stand before the walls of ${castle.name}.`],
  });
}
