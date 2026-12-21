import "server-only";
import { placeNews } from "./place-feed";
import { progressTutorial } from "./tutorial-progress";
import { GATHERING, MINES, SKILLS, digCooldown, type MineKey } from "@/content/gathering";

import { ITEMS, type ItemKey } from "@/content/items";
import { catchFish, chopTree, cutGem, distanceFromCapital, fishWait, gatherHerb, herbUpChance } from "./nature";
import { NATURE } from "@/content/nature";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { mineOre, prospect, skillUpChance, skillUpXp } from "./gathering";
import { loadAction } from "./load";
import { regenSettle } from "./regen";
import { digTreasure, openTreasure } from "./treasure";
import { worldTile } from "./world";
import { TREASURE } from "@/content/treasure";
import { STAMINA_REGEN_SECONDS, STEP_COST, isCityKey } from "@/content/world";
import { serverRng } from "./rng";
import { luckyRngFor } from "./luck";
import { auraNow } from "./auras";
import { wornBoost, wornSkill } from "./smithing";
import { BagFull, ensureRoom } from "./inventory";
import { harvestKey, patchAt, regrowSeconds } from "@/content/nature";

import { Conflict, loadView } from "./view";

/** Herbalists' signature: a second chance for Herbalism to grow. */
const HERB_WORD = "GREEN HAND";


class Empty extends Error {}

/** Current stock of a mine; a mine that ran dry refills after `refillHours`. */
async function mineStock(tx: Parameters<Parameters<typeof db.$transaction>[0]>[0], key: MineKey, now: Date) {
  const def = MINES[key];
  const mine = await tx.mine.findUnique({ where: { key } });
  if (!mine) return (await tx.mine.create({ data: { key, stock: def.stock, refilledAt: now } })).stock;
  if (now.getTime() - mine.refilledAt.getTime() >= def.refillHours * 3600_000) {
    return (await tx.mine.update({ where: { key }, data: { stock: def.stock, refilledAt: now } })).stock;
  }
  return mine.stock;
}

/** POST /api/gather — dig once in the mine you are standing in. */
export async function gather(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  if (character.fight) return jsonError("You are in a fight.", 400);
  const key = character.insideMine as MineKey | null;
  if (!key || !(key in MINES)) return jsonError("Go inside a mine first.", 400);

  const now = new Date();
  if (character.gatherReadyAt > now) {
    const wait = Math.ceil((character.gatherReadyAt.getTime() - now.getTime()) / 1000);
    return jsonError(`Your hands need a rest — ${wait} s.`, 400);
  }
  // Every dig costs as much stamina as a step.
  const stamina = regenSettle(
    { value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt },
    now,
    STAMINA_REGEN_SECONDS,
  );
  if (stamina.value < STEP_COST) return jsonError(`Too tired to dig — it takes ${STEP_COST} stamina.`, 400);

  const def = MINES[key];
  const skill = character[def.skill];
  // Rings and amulets of the trade make the skill count higher; the own points still decide its growth.
  const worn = wornSkill(character, skill, def.skill);
  const lucky = await luckyRngFor(character);
  let gold = 0;
  let ore: ItemKey | null = null;
  let skillUp = false;
  if (def.kind === "gold") {
    const r = prospect(worn, serverRng, skill); // the nugget size is not a success roll, so luck stays out
    // Greed: more gold from every nugget while it lasts.
    const greed = (auraNow(character)?.gold ?? 0) + wornBoost(character).gold;
    [gold, skillUp] = [Math.round(r.gold * (def.goldFactor ?? 1) * (1 + greed / 100)), r.skillUp];
  } else {
    // Every ore mine (the Pit too) gives any ore, every gem mine any tiny stone.
    const r =
      def.kind === "gem"
        ? cutGem(worn, lucky, undefined, skill)
        : (() => {
            const m = mineOre(worn, lucky, undefined, skill);
            return { item: m.ore, skillUp: m.skillUp };
          })();
    [ore, skillUp] = [r.item, r.skillUp];
  }
  const result = { skillUp };

  const log: string[] = [];
  if (gold > 0) log.push(`You dig out a nugget: +${gold} gold.`);
  else if (ore) log.push(def.kind === "gem" ? `You pry a stone loose: ${ITEMS[ore].name} goes into your bag.` : `You break off a piece: ${ITEMS[ore].name} goes into your bag.`);
  else log.push(def.kind === "gold" ? "Only dirt and pebbles this time." : "Your pick slips off the rock.");

  const newSkill = result.skillUp ? skill + 1 : skill;
  let progress = { xp: character.xp, level: character.level, statPoints: character.statPoints, levelsGained: 0 };
  if (result.skillUp) {
    const xp = skillUpXp(newSkill);
    progress = addExperience(character, xp);
    log.push(`${SKILLS[def.skill].name} grows to ${newSkill}! +${xp} experience.`);
    if (progress.levelsGained > 0) {
      log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
    }
  }

  try {
    await db.$transaction(async (tx) => {
      const stock = await mineStock(tx, key, now);
      const take = gold > 0 ? gold : ore ? 1 : 0;
      if (take > 0) {
        const taken = await tx.mine.updateMany({
          where: { key, stock: { gte: take } },
          data: { stock: { decrement: take } },
        });
        if (stock < take || taken.count !== 1) throw new Empty();
      }
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: {
          gold: { increment: gold },
          [def.skill]: newSkill,
          xp: progress.xp,
          level: progress.level,
          statPoints: progress.statPoints,
          gatherReadyAt: new Date(now.getTime() + digCooldown(newSkill) * 1000),
          stamina: stamina.value - STEP_COST,
          staminaUpdatedAt: stamina.updatedAt,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new Conflict();
      if (ore) {
        await ensureRoom(tx, character.id, 1);
        await tx.inventoryItem.upsert({
          where: { characterId_item: { characterId: character.id, item: ore } },
          create: { characterId: character.id, item: ore, quantity: 1 },
          update: { quantity: { increment: 1 } },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof Empty) return jsonError("The mine is dug out. It fills up again later.", 400);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    throw err;
  }

  await placeNews(character, [
    ...(gold > 0 ? [`+${gold} gold from the mine`] : ore ? [`found: ${ITEMS[ore].name}`] : []),
    ...(result.skillUp ? [`${SKILLS[def.skill].name} grows to ${newSkill}`] : []),
    ...(progress.levelsGained > 0 ? [`reaches level ${progress.level}!`] : []),
  ]);
  if (gold > 0) log.push(...(await progressTutorial(character.id, "dig_gold")));
  if (ore && def.kind !== "gem") log.push(...(await progressTutorial(character.id, "mine_ore")));
  return Response.json({ character: await loadView(character.id, now), log });
}

/** POST /api/treasure — dig for buried treasure on an open tile of the world map. */
export async function digForTreasure(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  if (character.fight) return jsonError("You are in a fight.", 400);
  if (character.inCity || character.insideMine) return jsonError("Dig out in the open lands, not here.", 400);
  if (worldTile(character.x, character.y).safe) return jsonError("The ground here is all stone and walls. Try open land.", 400);

  const now = new Date();
  if (character.gatherReadyAt > now) {
    const wait = Math.ceil((character.gatherReadyAt.getTime() - now.getTime()) / 1000);
    return jsonError(`Your hands need a rest — ${wait} s.`, 400);
  }
  const stamina = regenSettle(
    { value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt },
    now,
    STAMINA_REGEN_SECONDS,
  );
  if (stamina.value < TREASURE.staminaCost) return jsonError(`Too tired to dig — it takes ${TREASURE.staminaCost} stamina.`, 400);

  // Your own treasure map's cross is here: the chest is found at once.
  const map = await db.treasureMap.findFirst({
    where: { characterId: character.id, x: character.x, y: character.y, expiresAt: { gt: now } },
    orderBy: { createdAt: "asc" },
  });
  const log: string[] = [];
  let result: { gold: number; item: ItemKey | null; skillUp: boolean };
  if (map && isCityKey(map.city)) {
    const chest = openTreasure(map.city, serverRng);
    result = { ...chest, skillUp: serverRng.chance(skillUpChance(character.treasure)) };
    log.push(`Right under the cross on your map: an old chest! +${chest.gold} gold, and ${ITEMS[chest.item].name} goes into your bag.`);
  } else {
    result = digTreasure(character.treasure, serverRng);
    if (result.gold > 0) log.push(`Your shovel hits a little pouch: +${result.gold} gold.`);
    else if (result.item) log.push(`You dig up something old: ${ITEMS[result.item].name} goes into your bag.`);
    else log.push("Just roots and earth.");
  }

  const newSkill = result.skillUp ? character.treasure + 1 : character.treasure;
  let progress = { xp: character.xp, level: character.level, statPoints: character.statPoints, levelsGained: 0 };
  if (result.skillUp) {
    const xp = skillUpXp(newSkill);
    progress = addExperience(character, xp);
    log.push(`Treasure hunting grows to ${newSkill}! +${xp} experience.`);
    if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
  }

  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: {
          gold: { increment: result.gold },
          treasure: newSkill,
          xp: progress.xp,
          level: progress.level,
          statPoints: progress.statPoints,
          stamina: stamina.value - TREASURE.staminaCost,
          staminaUpdatedAt: stamina.updatedAt,
          gatherReadyAt: new Date(now.getTime() + GATHERING.cooldownSeconds * 1000),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new Conflict();
      if (map) {
        const gone = await tx.treasureMap.deleteMany({ where: { id: map.id } });
        if (gone.count !== 1) throw new Conflict();
      }
      if (result.item) {
        await ensureRoom(tx, character.id, 1);
        await tx.inventoryItem.upsert({
          where: { characterId_item: { characterId: character.id, item: result.item } },
          create: { characterId: character.id, item: result.item, quantity: 1 },
          update: { quantity: { increment: 1 } },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id, now), log });
}

const WILD = ["herbs", "wood", "fish"] as const;
type WildAction = (typeof WILD)[number];

/** POST /api/wild — { action: herbs | wood | fish }: gather on the world map tile you stand on. */
export async function gatherWild(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const action = body.action as WildAction;
  if (!WILD.includes(action)) return jsonError("Unknown action.", 400);
  if (character.fight) return jsonError("You are in a fight.", 400);
  if (character.inCity || character.insideMine) return jsonError("Go out into the open lands first.", 400);
  const tile = worldTile(character.x, character.y);
  if (action === "fish" && !tile.river) return jsonError("There is no water here. The Brightwater river runs east of the capital.", 400);
  if (action === "herbs" && !tile.herbs) return jsonError("No herbs grow here. They grow on one meadow tile in five, and on every tile of the herb glades near the cities (see the map).", 400);
  if (action === "wood" && !tile.trees) return jsonError("No good trees here. They stand on one forest tile in five, and on every tile of the groves near the cities (see the map).", 400);

  const now = new Date();
  if (character.gatherReadyAt > now) {
    const wait = Math.ceil((character.gatherReadyAt.getTime() - now.getTime()) / 1000);
    return jsonError(`Your hands need a rest — ${wait} s.`, 400);
  }
  // A picked herb tile and a felled tree grow back after a while.
  const harvest = action === "fish" ? null : harvestKey(action, character.x, character.y);
  if (harvest) {
    const row = await db.harvest.findUnique({ where: { key: harvest } });
    if (row && row.readyAt > now) {
      const left = Math.ceil((row.readyAt.getTime() - now.getTime()) / 60_000);
      return jsonError(action === "herbs" ? `The herbs here are picked. They grow back in ${left} min.` : `The tree here is felled. A new one grows in ${left} min.`, 400);
    }
  }
  const stamina = regenSettle(
    { value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt },
    now,
    STAMINA_REGEN_SECONDS,
  );
  const cost = action === "wood" ? NATURE.chopStamina : 0;
  if (stamina.value < cost) return jsonError(`Too tired — chopping takes ${cost} stamina.`, 400);

  const skillKey = action === "herbs" ? "herbalism" : action === "wood" ? "woodcutting" : "fishing";
  const skill = character[skillKey];
  const worn = wornSkill(character, skill, skillKey);
  const distance = distanceFromCapital(character.x, character.y);
  const lucky = await luckyRngFor(character);
  const result =
    action === "herbs"
      ? gatherHerb(worn, distance, lucky, skill, patchAt(character.x, character.y)?.kind === "glade")
      : action === "wood"
        ? chopTree(worn, distance, serverRng, tile.nuts === true, skill)
        : catchFish(worn, serverRng, skill);
  const wait = action === "fish" ? fishWait(worn) : GATHERING.cooldownSeconds;

  const log: string[] = [];
  if (!result.item) log.push("You search the grass but find nothing useful.");
  else if (action === "herbs") log.push(`You pick ${ITEMS[result.item].name}.`);
  else if (action === "wood") log.push(`Thunk, thunk… ${ITEMS[result.item].name} goes into your bag.`);
  else log.push(result.item === "old_boot" ? "A tug on the line… an Old Boot. Well, it counts." : `A bite! You pull out a ${ITEMS[result.item].name}.`);

  if (action === "herbs" && result.item && !result.skillUp && character.gear.some((g) => g.equipped && g.signature === HERB_WORD)) {
    result.skillUp = serverRng.chance(herbUpChance(skill));
  }
  const newSkill = result.skillUp ? skill + 1 : skill;
  let progress = { xp: character.xp, level: character.level, statPoints: character.statPoints, levelsGained: 0 };
  if (result.skillUp) {
    const xp = skillUpXp(newSkill);
    progress = addExperience(character, xp);
    log.push(`${SKILLS[skillKey].name} grows to ${newSkill}! +${xp} experience.`);
    if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
  }

  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: {
          [skillKey]: newSkill,
          xp: progress.xp,
          level: progress.level,
          statPoints: progress.statPoints,
          stamina: stamina.value - cost,
          staminaUpdatedAt: stamina.updatedAt,
          gatherReadyAt: new Date(now.getTime() + wait * 1000),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new Conflict();
      if (result.item) {
        await ensureRoom(tx, character.id, 1);
        await tx.inventoryItem.upsert({
          where: { characterId_item: { characterId: character.id, item: result.item } },
          create: { characterId: character.id, item: result.item, quantity: 1 },
          update: { quantity: { increment: 1 } },
        });
        if (harvest) {
          const readyAt = new Date(now.getTime() + regrowSeconds(action as "herbs" | "wood", action === "herbs" ? worn : skill) * 1000);
          await tx.harvest.upsert({ where: { key: harvest }, create: { key: harvest, readyAt }, update: { readyAt } });
        }
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    throw err;
  }
  if (result.item && harvest) {
    const min = Math.ceil(regrowSeconds(action as "herbs" | "wood", action === "herbs" ? worn : skill) / 60);
    log.push(action === "herbs" ? `The patch is bare now. It grows back in ${min} min.` : `The tree is down. A new one grows here in ${min} min.`);
  }
  await placeNews(character, [
    ...(result.item ? [`found: ${ITEMS[result.item].name}`] : []),
    ...(result.skillUp ? [`${SKILLS[skillKey].name} grows to ${newSkill}`] : []),
    ...(progress.levelsGained > 0 ? [`reaches level ${progress.level}!`] : []),
  ]);
  return Response.json({ character: await loadView(character.id, now), log });
}
