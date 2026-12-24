import "server-only";
import { ITEMS } from "@/content/items";
import { TRADERS, TRADER_GROUPS, traderAt, type TraderGroup } from "@/content/quests";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { NotEnough, giveItems, saveCharacter, takeItems, BagFull } from "./inventory";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";

/** Has this hero helped every trader of the ring? */
export const ringDone = (done: string[], group: TraderGroup) => TRADERS.filter((t) => t.group === group).every((t) => done.includes(t.key));

/** POST /api/quest — give the trader on your tile what they want, or collect the trademaster's bonus. */
export async function quest(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (character.inCity || character.insideMine) return jsonError("Nobody here wants anything.", 400);
  const who = traderAt(character.x, character.y);
  if (!who) return jsonError("Nobody here wants anything.", 400);

  const log: string[] = [];
  let key: string;
  let xp: number;
  let gold: number;
  let take = {};
  let give = {};
  if (who.kind === "trader") {
    const t = who.trader;
    key = t.key;
    if (character.quests.includes(key)) return jsonError(`${t.name} already has what they needed. Thank you!`, 400);
    ({ xp, gold } = t);
    take = { [t.wants]: t.quantity };
    log.push(`${t.name} takes ${t.quantity} ${ITEMS[t.wants].name}: "Just what I needed!" +${xp} experience, +${gold} gold.`);
  } else {
    const g = TRADER_GROUPS[who.group];
    key = g.master.key;
    if (character.quests.includes(key)) return jsonError(`${g.master.name} has paid you already.`, 400);
    if (!ringDone(character.quests, who.group)) return jsonError(`Help every trader of ${g.name} first.`, 400);
    ({ xp, gold } = g);
    give = { [g.item]: 1 };
    log.push(`${g.master.name}: "The whole ring speaks of you!" +${xp} experience, +${gold} gold and a ${ITEMS[g.item].name}.`);
  }
  const p = addExperience(character, xp);
  if (p.levelsGained > 0) log.push(`Level up! You are now level ${p.level}. +${p.levelsGained * 5} stat points.`);

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, {
        quests: [...character.quests, key],
        xp: p.xp,
        level: p.level,
        statPoints: p.statPoints,
        gold: { increment: gold },
      });
      await takeItems(tx, character.id, take);
      await giveItems(tx, character.id, give);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`You do not have enough ${err.message}.`, 400);
    throw err;
  }
  countGold(["earned", "quests", gold]);
  return Response.json({ character: await loadView(character.id), log });
}
