import "server-only";
import { STARTING_STATS } from "@/content/character";
import { CLASSES, CLASS_RULES, MASTERIES, TRIAL, classTrainerAt, trialMonster } from "@/content/classes";
import { MONSTERS } from "@/content/monsters";
import { serverRng } from "./rng";
import { TRAINER_LORE } from "@/content/trainer-lore";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { STAT_POINTS_PER_LEVEL } from "./leveling";
import { saveCharacter } from "./inventory";
import { syncLife } from "./equipment";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";

const article = (name: string) => `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;

type Hero = { level: number; hp: number; mana: number; stamina: number; lifeBonus: number; manaBonus: number };

/** A new class, a mastery or the Unbinder: stats go back to a fresh hero's and every point is free to spend again. Gear life and mana stay. */
function freshStats(c: Hero) {
  const maxHp = STARTING_STATS.maxHp + c.lifeBonus;
  const maxMana = STARTING_STATS.maxMana + c.manaBonus;
  return {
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
    maxStamina: STARTING_STATS.maxStamina,
    stamina: Math.min(c.stamina, STARTING_STATS.maxStamina),
    statPoints: (c.level - 1) * STAT_POINTS_PER_LEVEL,
  };
}

const freeLine = (level: number) => `Your stats are free again: ${(level - 1) * STAT_POINTS_PER_LEVEL} points to spend on the hero page.`;

/** POST /api/class — { action: "choose" | "master" | "reset" } at the trainer on your tile. */
export async function heroClass(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  const who = character.inCity || character.insideMine ? null : classTrainerAt(character.x, character.y);
  if (!who) return jsonError("There is no trainer here.", 400);
  const L = character.level;
  let data: Record<string, unknown>;
  let log: string[];

  if (body.action === "choose") {
    if (who.kind !== "class") return jsonError("This trainer does not teach a class.", 400);
    const def = CLASSES[who.key];
    if (character.heroClass) return jsonError("You already have a class. The Unbinder can free you of it.", 400);
    if (character.xp < CLASS_RULES.classXp) return jsonError(`You need ${CLASS_RULES.classXp.toLocaleString("en")} experience.`, 400);
    const gold = L * CLASS_RULES.classGoldPerLevel;
    if (character.gold < gold) return jsonError(`It costs ${gold} gold.`, 400);
    data = { ...freshStats(character), heroClass: who.key, mastery: null, gold: { decrement: gold } };
    log = [TRAINER_LORE[who.key].rite, `${def.trainer.name} accepts you. You are now ${article(def.name)}! (−${gold} gold)`, freeLine(L)];
  } else if (body.action === "trial") {
    if (who.kind !== "mastery") return jsonError("This trainer does not teach a mastery.", 400);
    const def = MASTERIES[who.key];
    if (character.heroClass !== def.from) return jsonError(`Only a ${CLASSES[def.from].name} can learn this.`, 400);
    if (character.mastery) return jsonError("You already have a mastery.", 400);
    if (character.trialPassed === who.key) return jsonError("You have already won this trial.", 400);
    if (character.xp < CLASS_RULES.masteryXp) return jsonError(`You need ${CLASS_RULES.masteryXp.toLocaleString("en")} experience.`, 400);
    if (character.gear.some((g) => g.equipped)) return jsonError("Take off all your gear first: the trial is fought bare.", 400);
    if (character.hp < character.maxHp) return jsonError("Come back at full health.", 400);
    const hp = serverRng.int(TRIAL.hpMin, TRIAL.hpMax);
    const foe = trialMonster(who.key);
    await db.fight.create({ data: { characterId: character.id, monster: foe, monsterHp: hp, monsterMaxHp: hp, trial: who.key } });
    return Response.json({
      character: await loadView(character.id),
      log: [
        foe === TRIAL.monster
          ? `${def.trainer.name}: «Show me what you are without your armour.» The ${MONSTERS[foe].name} steps forward!`
          : `${def.trainer.name}: «Show me what you are without your armour.» The gates grind open, and ${MONSTERS[foe].name} walks out onto the sand!`,
      ],
    });
  } else if (body.action === "master") {
    if (who.kind !== "mastery") return jsonError("This trainer does not teach a mastery.", 400);
    const def = MASTERIES[who.key];
    if (character.heroClass !== def.from) return jsonError(`Only a ${CLASSES[def.from].name} can learn this.`, 400);
    if (character.mastery) return jsonError("You already have a mastery.", 400);
    if (character.xp < CLASS_RULES.masteryXp) return jsonError(`You need ${CLASS_RULES.masteryXp.toLocaleString("en")} experience.`, 400);
    if (character.trialPassed !== who.key) return jsonError("Win the trial first: fight the Warden of the Trial without any gear.", 400);
    // The trial is the price: a mastery costs no gold.
    data = { ...freshStats(character), mastery: who.key, trialPassed: null };
    log = [TRAINER_LORE[who.key].rite, `${def.trainer.name} teaches you the last secrets. You are now ${article(def.name)}!`, freeLine(L)];
  } else if (body.action === "reset") {
    if (who.kind !== "unbinder") return jsonError("Only the Unbinder can do that.", 400);
    const gold = L * CLASS_RULES.resetGoldPerLevel;
    if (character.gold < gold) return jsonError(`It costs ${gold} gold.`, 400);
    data = {
      ...freshStats(character),
      heroClass: null,
      mastery: null,
      trialPassed: null,
      gold: { decrement: gold },
    };
    log = [TRAINER_LORE.unbinder.rite, `Maelis whispers an old word. Your stats are free again: ${(L - 1) * STAT_POINTS_PER_LEVEL} points to spend. You are a Commoner. (−${gold} gold)`];
  } else return jsonError("Unknown action.", 400);

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await syncLife(tx, character.id);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log });
}
