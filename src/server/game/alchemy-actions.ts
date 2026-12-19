import "server-only";
import { ALCHEMY } from "@/content/alchemy";
import { STAMINA_REGEN_SECONDS } from "@/content/world";
import { isMonsterKey } from "./combat";
import { deathData, poisonKill } from "./fight-actions";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { brewChance, brewResult, brewSkillUpChance, checkIngredients, drinkEffect, elixirName, elixirPrice, vialChance } from "./alchemy";
import { MONSTERS } from "@/content/monsters";
import { addExperience } from "./character";
import { hpPeriod, hpRegen } from "./character-view";
import { monsterBlow } from "./combat";
import { skillUpXp } from "./gathering";
import { NotEnough, countsText, saveCharacter, takeItems, BagFull } from "./inventory";
import { loadAction } from "./load";
import { regenSettle } from "./regen";
import { serverRng } from "./rng";
import { luckyRngFor } from "./luck";
import { wornSkill } from "./smithing";
import { Conflict, loadView } from "./view";
import { atBuilding } from "./world";

/** POST /api/alchemy — { herbs: { yarrow: 2, ... } }: brew one elixir at the Alchemist's Lab. */
export async function brew(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "alchemist")) return jsonError("Go to the Alchemist's Lab first.", 400);
  const lucky = await luckyRngFor(character);
  // Healers' rings make Alchemy count higher for the brew; growth still uses the own points.
  const brewSkill = wornSkill(character, character.alchemy, "alchemy");
  const check = checkIngredients(body.herbs);
  if (!check.ok) return jsonError(check.reason, 400);
  const { stats, poison } = brewResult(check.items);
  const now = new Date();
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let made = false;
  let vial = 0;
  const onlyPoison = poison > 0 && Object.values(stats).every((v) => v === 0);

  if (onlyPoison) {
    // Only poisonous herbs: a poison vial for the first-aid kit.
    const strength = Math.min(ALCHEMY.vialMaxPoison, poison);
    if (!lucky.chance(vialChance(brewSkill, strength))) {
      log.push("The poison boils over and turns to harmless steam. The herbs are lost.");
    } else {
      made = true;
      vial = strength;
      log.push(`Green fumes curl up. You fill a ${elixirName({ ...stats, poison: strength })}.`);
      if (serverRng.chance(brewSkillUpChance(character.alchemy, check.count))) {
        const skill = character.alchemy + 1;
        const xp = skillUpXp(skill);
        const progress = addExperience(character, xp);
        data = { alchemy: skill, xp: progress.xp, level: progress.level, statPoints: progress.statPoints };
        log.push(`Alchemy grows to ${skill}! +${xp} experience.`);
        if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
      }
    }
  } else if (poison > 0) {
    // A poisonous herb in an elixir: the pot explodes.
    const hp = regenSettle(hpRegen(character), now, hpPeriod(character));
    const left = Math.max(1, hp.value - poison * ALCHEMY.blastFactor);
    log.push(`BOOM! The poison in the pot explodes. You lose ${hp.value - left} health and all the ingredients.`);
    data = { hp: left, hpUpdatedAt: hp.updatedAt };
  } else if (!lucky.chance(brewChance(brewSkill, check.count))) {
    log.push("The brew turns to grey sludge. The ingredients are lost.");
  } else {
    made = true;
    log.push(`The pot glows. You pour out an ${elixirName(stats)}.`);
    if (serverRng.chance(brewSkillUpChance(character.alchemy, check.count))) {
      const skill = character.alchemy + 1;
      const xp = skillUpXp(skill);
      const progress = addExperience(character, xp);
      data = { alchemy: skill, xp: progress.xp, level: progress.level, statPoints: progress.statPoints };
      log.push(`Alchemy grows to ${skill}! +${xp} experience.`);
      if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
    }
  }

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await takeItems(tx, character.id, check.items);
      if (made) {
        await tx.elixir.upsert({
          where: { characterId_place_life_mana_attack_defense_stamina_poison: { characterId: character.id, place: "", ...stats, poison: vial } },
          create: { characterId: character.id, ...stats, poison: vial, quantity: 1 },
          update: { quantity: { increment: 1 } },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`You don't have ${countsText(check.items)}.`, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id, now), log });
}

/** POST /api/elixir — { id, action: "drink" | "sell" | "drop", quantity? (selling only) }. Drinking in a fight gives the monster a free blow. */
export async function useElixir(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const action = typeof body.action === "string" ? body.action : "drink";
  if (!["drink", "sell", "drop"].includes(action)) return jsonError("Unknown action.", 400);
  if (typeof body.id !== "string") return jsonError("Which elixir?", 400);
  const elixir = await db.elixir.findFirst({ where: { id: body.id, characterId: character.id, place: "", quantity: { gt: 0 } } });
  if (!elixir) return jsonError("You don't have that elixir.", 400);
  if (action === "sell" && !atBuilding(character, "pawnshop")) return jsonError("The pawnshop buys elixirs.", 400);
  // Only selling takes several at once; drinking, throwing and pouring out are one at a time.
  const count = action === "sell" ? Math.floor(Number(body.quantity ?? 1)) : 1;
  if (!Number.isFinite(count) || count < 1 || count > elixir.quantity) return jsonError(`You have only ${elixir.quantity}.`, 400);
  if (action !== "drink" && character.fight) return jsonError("You are in a fight!", 400);

  const now = new Date();
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let lost = false;
  let venom = 0;
  let struck = false;
  if (action === "drink" && elixir.poison > 0) {
    // A poison vial is thrown, not drunk: only in a monster fight.
    const fight = character.fight;
    if (!fight || !isMonsterKey(fight.monster)) return jsonError("Throw it at a monster in a fight.", 400);
    const hp = regenSettle(hpRegen(character), now, hpPeriod(character));
    const name = MONSTERS[fight.monster].name;
    // The poison bites at once: its full strength, through any hide.
    venom = Math.min(elixir.poison, fight.monsterHp);
    log.push(`You throw the ${elixirName(elixir)} at the ${name}. The poison eats into it: ${elixir.poison} damage.`);
    if (venom >= fight.monsterHp) {
      log.push(`The ${name} is defeated!`);
      return poisonKill(character, log, hp.value, hp.updatedAt, now, async (tx) => {
        const taken = await tx.elixir.updateMany({ where: { id: elixir.id, quantity: { gte: 1 } }, data: { quantity: { decrement: 1 } } });
        if (taken.count !== 1) throw new Conflict();
        await tx.elixir.deleteMany({ where: { id: elixir.id, quantity: { lte: 0 } } });
      });
    }
    const blow = monsterBlow({ ...character, hp: hp.value, asleep: fight.sleep > 0, trialBlows: fight.trialBlows }, fight.monster, serverRng);
    log.push(...blow.log);
    lost = blow.lost;
    struck = "struck" in blow;
    data = lost ? { ...deathData(character, now, log), buffAttack: 0, buffDefense: 0 } : { hp: blow.playerHp, hpUpdatedAt: hp.updatedAt };
  } else if (action === "drink") {
    const hp = regenSettle(hpRegen(character), now, hpPeriod(character));
    const stamina = regenSettle({ value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt }, now, STAMINA_REGEN_SECONDS);
    let hpNow = hp.value;
    if (character.fight && isMonsterKey(character.fight.monster)) {
      const asleep = character.fight.sleep > 0;
      const blow = monsterBlow({ ...character, hp: hpNow, asleep, trialBlows: character.fight.trialBlows }, character.fight.monster, serverRng);
      log.push(asleep ? "You drink while the monster sleeps." : "You drink while the monster swings at you.", ...blow.log);
      hpNow = blow.playerHp;
      lost = blow.lost;
      struck = "struck" in blow;
    }
    if (!lost) {
      const effect = drinkEffect({ ...character, hp: hpNow, stamina: stamina.value }, elixir);
      log.push(`You drink the ${elixirName(elixir)}.`);
      if (effect.buffAttack > character.buffAttack || effect.buffDefense > character.buffDefense) log.push("You feel stronger — until the end of your next fight.");
      data = { ...effect, hpUpdatedAt: hp.updatedAt, staminaUpdatedAt: stamina.updatedAt };
    } else {
      data = { ...deathData(character, now, log), buffAttack: 0, buffDefense: 0 };
    }
  } else if (action === "sell") {
    const gold = elixirPrice(elixir) * count;
    log.push(count > 1 ? `The pawnbroker pays ${gold} gold for ${count} × ${elixirName(elixir)}.` : `The pawnbroker pays ${gold} gold for the ${elixirName(elixir)}.`);
    data = { gold: { increment: gold } };
  } else {
    log.push(`You pour the ${elixirName(elixir)} out.`);
  }
  // A sleeping monster may wake while you drink or throw, as after any turn.
  const sleepNow = action === "drink" && !lost && character.fight && isMonsterKey(character.fight.monster) ? character.fight.sleep : 0;
  const woke = sleepNow > 0 && serverRng.chance(sleepNow);
  if (woke && character.fight && isMonsterKey(character.fight.monster)) log.push(`The ${MONSTERS[character.fight.monster].name} wakes up!`);
  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      const taken = await tx.elixir.updateMany({ where: { id: elixir.id, quantity: { gte: count } }, data: { quantity: { decrement: count } } });
      if (taken.count !== 1) throw new Conflict();
      await tx.elixir.deleteMany({ where: { id: elixir.id, quantity: { lte: 0 } } });
      if (lost) await tx.fight.deleteMany({ where: { characterId: character.id } });
      else if (venom > 0 || woke || struck) {
        const hit = await tx.fight.updateMany({
          where: { characterId: character.id, ...(venom > 0 || struck ? { monsterHp: character.fight!.monsterHp } : {}) },
          data: {
            ...(venom > 0 ? { monsterHp: { decrement: venom } } : {}),
            ...(woke ? { sleep: 0 } : {}),
            // A trial foe counts its blows: the next one kills.
            ...(struck ? { trialBlows: { increment: 1 } } : {}),
          },
        });
        if (hit.count !== 1) throw new Conflict();
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({ character: await loadView(character.id, now), log });
}
