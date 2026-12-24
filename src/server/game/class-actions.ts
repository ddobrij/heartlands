import "server-only";
import { STARTING_STATS } from "@/content/character";
import { CLASSES, CLASS_RULES, MASTERIES, TRIAL, TRIAL_SCENES, classTrainerAt, freeRespecOn, trialMonster } from "@/content/classes";
import { MONSTERS } from "@/content/monsters";
import { serverRng } from "./rng";
import { TRAINER_LORE } from "@/content/trainer-lore";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { STAT_POINTS_PER_LEVEL } from "./leveling";
import { saveCharacter } from "./inventory";
import { syncLife } from "./equipment";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";
import { trialBlow } from "./combat";
import { deathData } from "./fight-actions";
import { placeNews } from "./place-feed";

const article = (name: string) => `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;

type Hero = { level: number; hp: number; mana: number; stamina: number; lifeBonus: number; manaBonus: number; staminaBonus: number };

/** A new class, a mastery or the Unbinder: stats go back to a fresh hero's and every point is free to spend again. Gear life, mana and stamina stay. */
function freshStats(c: Hero) {
  const maxHp = STARTING_STATS.maxHp + c.lifeBonus;
  // A mana minus (Demon's Soul) stops at 0; the bonus keeps what was really taken.
  const maxMana = Math.max(0, STARTING_STATS.maxMana + c.manaBonus);
  return {
    manaBonus: maxMana - STARTING_STATS.maxMana,
    strength: STARTING_STATS.strength,
    agility: STARTING_STATS.agility,
    attack: STARTING_STATS.attack,
    defense: STARTING_STATS.defense,
    knowledge: STARTING_STATS.knowledge,
    energy: STARTING_STATS.energy,
    maxHp,
    hp: Math.min(c.hp, maxHp),
    maxMana,
    mana: Math.min(c.mana, maxMana),
    maxStamina: STARTING_STATS.maxStamina + c.staminaBonus,
    stamina: Math.min(c.stamina, STARTING_STATS.maxStamina + c.staminaBonus),
    statPoints: (c.level - 1) * STAT_POINTS_PER_LEVEL,
  };
}

const freeLine = (level: number) => `Your stats are free again: ${(level - 1) * STAT_POINTS_PER_LEVEL} points to spend on the hero page.`;

/** POST /api/class — { action: "choose" | "master" | "reset" | "respec" } at the trainer on your tile. */
export async function heroClass(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  const who = character.inCity || character.insideMine ? null : classTrainerAt(character.x, character.y);
  if (!who) return jsonError("There is no trainer here.", 400);
  const L = character.level;
  let data: Record<string, unknown>;
  let paid = 0;
  let log: string[];

  if (body.action === "choose") {
    if (who.kind !== "class") return jsonError("This trainer does not teach a class.", 400);
    const def = CLASSES[who.key];
    if (character.heroClass) return jsonError("You already have a class. The Unbinder can free you of it.", 400);
    if (character.xp < CLASS_RULES.classXp) return jsonError(`You need ${CLASS_RULES.classXp.toLocaleString("en")} experience.`, 400);
    const gold = L * CLASS_RULES.classGoldPerLevel;
    if (character.gold < gold) return jsonError(`It costs ${gold} gold.`, 400);
    paid = gold;
    data = { ...freshStats(character), heroClass: who.key, mastery: null, gold: { decrement: gold } };
    log = [TRAINER_LORE[who.key].rite, `${def.trainer.name} accepts you. You are now ${article(def.name)}! (−${gold} gold)`, freeLine(L)];
  } else if (body.action === "trial") {
    if (who.kind !== "mastery") return jsonError("This trainer does not teach a mastery.", 400);
    const def = MASTERIES[who.key];
    if (character.heroClass !== def.from) return jsonError(`Only a ${CLASSES[def.from].name} can learn this.`, 400);
    if (character.mastery) return jsonError("You already have a mastery.", 400);
    if (character.trialPassed === who.key) return jsonError("You have already won this trial.", 400);
    if (character.level < CLASS_RULES.masteryLevel) return jsonError(`You need level ${CLASS_RULES.masteryLevel}.`, 400);
    // Bare means bare: no gear, no rings, bracelets, amulets or gems.
    if (character.gear.some((g) => g.equipped) || character.art1 || character.art2 || character.art3) {
      return jsonError("Take off everything first, artifacts too: the trial is fought bare.", 400);
    }
    if (character.hp < character.maxHp) return jsonError("Come back at full health.", 400);
    const hp = serverRng.int(TRIAL.hpMin, TRIAL.hpMax);
    const foe = trialMonster(who.key);
    const name = MONSTERS[foe].name;
    const trialLog = TRIAL_SCENES[who.key]
      ? [`${def.trainer.name}: «Show me what you are without your armour.»`, TRIAL_SCENES[who.key]!.intro]
      : [`${def.trainer.name}: «Show me what you are without your armour.» The ${name} steps forward!`];
    // Sometimes the foe strikes as you step in; half of those blows are critical and kill at once.
    if (!serverRng.chance(TRIAL.firstStrike)) {
      await db.fight.create({ data: { characterId: character.id, monster: foe, monsterHp: hp, monsterMaxHp: hp, trial: who.key } });
      return Response.json({ character: await loadView(character.id), log: trialLog });
    }
    const now = new Date();
    const blow = trialBlow(name, character.hp, character.maxHp, 0, serverRng, serverRng.chance(TRIAL.firstCrit));
    trialLog.push(`The ${name} strikes first!`, ...blow.log);
    if (blow.lost) trialLog.push("The trial is lost.");
    const hero = blow.lost ? deathData(character, now, trialLog) : { hp: blow.playerHp, hpUpdatedAt: now };
    try {
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, hero);
        if (!blow.lost) {
          await tx.fight.create({ data: { characterId: character.id, monster: foe, monsterHp: hp, monsterMaxHp: hp, trial: who.key, trialBlows: 1 } });
        }
      });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
      throw err;
    }
    if (blow.lost) await placeNews(character, [`falls to the ${name}`]);
    return Response.json({ character: await loadView(character.id, now), log: trialLog });
  } else if (body.action === "master") {
    if (who.kind !== "mastery") return jsonError("This trainer does not teach a mastery.", 400);
    const def = MASTERIES[who.key];
    if (character.heroClass !== def.from) return jsonError(`Only a ${CLASSES[def.from].name} can learn this.`, 400);
    if (character.mastery) return jsonError("You already have a mastery.", 400);
    if (character.level < CLASS_RULES.masteryLevel) return jsonError(`You need level ${CLASS_RULES.masteryLevel}.`, 400);
    if (character.trialPassed !== who.key) return jsonError("Win the trial first, without any gear.", 400);
    // The trial is the price: a mastery costs no gold.
    data = { ...freshStats(character), mastery: who.key, trialPassed: null };
    log = [TRAINER_LORE[who.key].rite, `${def.trainer.name} teaches you the last secrets. You are now ${article(def.name)}!`, freeLine(L)];
  } else if (body.action === "reset") {
    if (who.kind !== "unbinder") return jsonError("Only the Unbinder can do that.", 400);
    const gold = L * CLASS_RULES.resetGoldPerLevel;
    if (character.gold < gold) return jsonError(`It costs ${gold} gold.`, 400);
    paid = gold;
    data = {
      ...freshStats(character),
      heroClass: null,
      mastery: null,
      trialPassed: null,
      gold: { decrement: gold },
    };
    log = [TRAINER_LORE.unbinder.rite, `Maelis whispers an old word. Your stats are free again: ${(L - 1) * STAT_POINTS_PER_LEVEL} points to spend. You are a Commoner. (−${gold} gold)`];
    // Only two masteries can hold a second weapon: it comes off with the mastery.
    if (character.gear.some((g) => g.equipped && g.offhand)) log.push("The weapon slips out of your second hand and goes into the bag.");
  } else if (body.action === "respec") {
    if (who.kind !== "unbinder") return jsonError("Only the Unbinder can do that.", 400);
    if (!freeRespecOn()) return jsonError("Maelis's gift is over.", 400);
    // Only the points: class, mastery and gold stay.
    data = freshStats(character);
    log = ["Maelis turns a page back, and your strength forgets where it was spent.", freeLine(L)];
  } else return jsonError("Unknown action.", 400);

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      if (body.action === "reset") await tx.gear.updateMany({ where: { ownerId: character.id, offhand: true }, data: { equipped: false, offhand: false } });
      await syncLife(tx, character.id);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  countGold(["spent", "trainers", paid]);
  return Response.json({ character: await loadView(character.id), log });
}
