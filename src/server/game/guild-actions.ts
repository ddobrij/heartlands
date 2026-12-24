import "server-only";
import { guildDay, guildTasks, taskText } from "@/content/guild";
import { ITEMS } from "@/content/items";
import { CITY_DEFS, isCityKey } from "@/content/world";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { NotEnough, giveItems, saveCharacter, takeItems, BagFull } from "./inventory";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";
import { atBuilding, cityOf } from "./world";
import { activeTask } from "./guild";

/** POST /api/guild — { action: "take", index } | { action: "hand_in" } | { action: "drop" }. */
export async function guild(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  const now = new Date();
  const day = guildDay(now);
  const current = activeTask(character.guildTask);

  if (body.action === "drop") {
    if (!current) return jsonError("You have no guild task.", 400);
    return save(character, { guildTask: null }, {}, {}, [`You give up the task: ${taskText(current)}.`]);
  }

  if (!atBuilding(character, "guild")) return jsonError("Go to the Guild Hall first.", 400);
  const city = cityOf(character);
  if (!isCityKey(city)) return jsonError("There is no guild here.", 400);

  if (body.action === "take") {
    if (current) return jsonError("Finish or give up your current task first.", 400);
    const tasks = guildTasks(city, day);
    const index = Number(body.index);
    const task = tasks[index];
    if (!task) return jsonError("Which task?", 400);
    if (character.guildDone.includes(task.id)) return jsonError("You have done that one today.", 400);
    return save(character, { guildTask: { ...task, have: 0 } }, {}, {}, [`You take the task: ${taskText(task)}.`]);
  }

  if (body.action === "hand_in") {
    if (!current) return jsonError("You have no guild task.", 400);
    if (current.city !== city) return jsonError(`Report to the Guild Hall of ${CITY_DEFS[current.city].name}.`, 400);
    if (current.kind === "hunt" && current.have < current.need) return jsonError(`Not yet: ${current.have}/${current.need}.`, 400);
    const take = current.kind === "bring" && current.item ? { [current.item]: current.need } : {};
    const give = current.prize ? { [current.prize]: 1 } : {};
    const p = addExperience(character, current.xp);
    const log = [`The guild pays you: +${current.xp} experience, +${current.gold} gold${current.prize ? `, and a ${ITEMS[current.prize].name}` : ""}.`];
    if (p.levelsGained > 0) log.push(`Level up! You are now level ${p.level}. +${p.levelsGained * 5} stat points.`);
    // Keep only today's finished ids.
    const done = [...character.guildDone.filter((id) => id.startsWith(day)), current.id];
    return save(character, { guildTask: null, guildDone: done, xp: p.xp, level: p.level, statPoints: p.statPoints, gold: { increment: current.gold } }, take, give, log, current.gold);
  }
  return jsonError("Unknown action.", 400);
}

async function save(
  character: Parameters<typeof saveCharacter>[1],
  data: Record<string, unknown>,
  take: Record<string, number>,
  give: Record<string, number>,
  log: string[],
  earned = 0,
) {
  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await takeItems(tx, character.id, take);
      await giveItems(tx, character.id, give);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`You do not have enough ${err.message}.`, 400);
    throw err;
  }
  countGold(["earned", "guild", earned]);
  return Response.json({ character: await loadView(character.id), log });
}
