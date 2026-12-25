
import { auraNow, castPoison, summonOf, testCastMark } from "./auras";
import "server-only";
import { placeNews } from "./place-feed";
import { bagRoom, fitLoot, type Tx } from "./inventory";
import { progressTutorial } from "./tutorial-progress";
import { ITEMS } from "@/content/items";
import { CAPITAL, CITY_DEFS, isCityKey } from "@/content/world";
import { COMBAT, HUNTING, MONSTERS, ripperUpChance } from "@/content/monsters";
import type { MonsterDef, MonsterKey } from "@/content/monsters";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { hpSettle } from "./character-view";
import {
  attackRound,
  castRound,
  deathPenalty,
  fleeRound,
  isMonsterKey,
  rollDrops,
  rollScroll,
  rollWildLoot,
  rollCityLoot,
  type WildFind,
  type RoundResult,
  guardRound,
  type Guards,
} from "./combat";
import { cityAnimals, settleStamina } from "./world";
import { gearBonus, wearsBow, wornBoost, wornPoison, heroSpellPower } from "./smithing";
import { countKill } from "./guild";
import { SPELLS, SPELL_RULES, hpCeiling, isSpellKey, knownSpells, type SpellDef, paysStamina } from "@/content/spells";
import { manaPeriod, manaRegen } from "./character-view";
import { MASTERIES, TRIAL_SCENES, classBonus, isMasteryKey, tameFactor, withClass } from "@/content/classes";
import { activePet, canTame, petLeavesAt, tameChance } from "./taming";
import { skillUpChance, skillUpXp } from "./gathering";
import { hitChance, strike } from "./combat";
import { Gone, releaseAnimal, takeAnimal } from "./street";
import { loadAction } from "./load";
import { regenSettle } from "./regen";
import { serverRng } from "./rng";
import { Conflict, loadView } from "./view";

type Loaded = Exclude<Awaited<ReturnType<typeof loadAction>>, { error: Response }>;
type Character = Loaded["character"];
type CharacterData = Parameters<typeof db.character.update>[0]["data"];
type FightChange =
  | "keep"
  | "delete"
  | ({ monsterHp: number } & FightGuards)
  | { create: MonsterKey; monsterHp: number; tile?: { x: number; y: number; slot: number } };
/** Last Stand, Mirror and the summoned creature count down. */
type FightGuards = Partial<Guards> & { summonTurns?: number; summon?: string; sleep?: number; trialBlows?: number };
type Extra = (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<void>;

/** A sleeping monster may wake after your turn (as in the old rules: Sleep 67%, deeper spells less). */
function wakeRoll(fight: { sleep: number; monster: string }, raw: { outcome: string; log: string[] }) {
  if (fight.sleep <= 0 || raw.outcome !== "continue") return 0;
  if (!serverRng.chance(fight.sleep)) return fight.sleep;
  raw.log.push(`The ${MONSTERS[fight.monster as MonsterKey].name} wakes up!`);
  return 0;
}

/** Poison thrown last round bites now: its full strength, through any hide. */
function venomBite(fight: { venom: number; monster: string; monsterHp: number }) {
  if (fight.venom <= 0 || !isMonsterKey(fight.monster)) return { monsterHp: fight.monsterHp, log: [] as string[] };
  const damage = fight.venom;
  const name = MONSTERS[fight.monster].name;
  const monsterHp = Math.max(0, fight.monsterHp - damage);
  const log = [`The poison eats into the ${name}: ${damage} damage.`];
  if (monsterHp === 0) log.push(`The ${name} is defeated!`);
  return { monsterHp, log };
}

/** What fell from a monster, for the clickable loot line. */
export type Loot = { key: string } | { gear: { kind: string; name: string; power: number; level: number; durability: number } };

async function respond(characterId: string, now: Date, log: string[], loot?: Loot[], picture?: string) {
  return Response.json({ character: await loadView(characterId, now), log, ...(loot?.length ? { loot } : {}), ...(picture ? { scene: picture } : {}) });
}

/** Runs all writes in one transaction, only if the character did not change meanwhile. */
async function commit(
  character: Character,
  data: CharacterData,
  fight: FightChange,
  loot: string[] = [],
  extra?: Extra,
) {
  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: { ...(data as object), version: { increment: 1 } },
      });
      if (updated.count !== 1) throw new Conflict();
      if (extra) await extra(tx);

      if (fight === "delete") {
        await tx.fight.deleteMany({ where: { characterId: character.id } });
        // Elixir attack and defense last until the end of the fight.
        if (character.buffAttack || character.buffDefense) {
          await tx.character.update({ where: { id: character.id }, data: { buffAttack: 0, buffDefense: 0 } });
        }
      } else if (fight !== "keep" && "create" in fight) {
        await tx.fight.create({
          data: {
            characterId: character.id,
            monster: fight.create,
            monsterHp: fight.monsterHp,
            tileX: fight.tile?.x,
            tileY: fight.tile?.y,
            slot: fight.tile?.slot,
          },
        });
      } else if (fight !== "keep") {
        await tx.fight.updateMany({
          where: { characterId: character.id },
          data: {
            monsterHp: fight.monsterHp,
            lastStand: fight.lastStand ?? 0,
            mirror: fight.mirror ?? 0,
            summonTurns: fight.summonTurns ?? 0,
            sleep: fight.sleep ?? 0,
            ...(fight.trialBlows !== undefined ? { trialBlows: fight.trialBlows } : {}),
            // Thrown poison bites once, at the start of the next round.
            venom: 0,
            ...(fight.summon ? { summon: fight.summon } : {}),
          },
        });
      }

      for (const item of loot) {
        await tx.inventoryItem.upsert({
          where: { characterId_item: { characterId: character.id, item } },
          create: { characterId: character.id, item, quantity: 1 },
          update: { quantity: { increment: 1 } },
        });
      }
    });
    return null;
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof Gone || (err as { code?: string }).code === "P2002") {
      return jsonError("Too late — that animal is gone.", 409);
    }
    throw err;
  }
}

/** Where the street animal of this fight lives, if it is one. */
type StreetSlot = { x: number; y: number; slot: number; take?: boolean };

function streetStep(slot: StreetSlot | null, outcome: "won" | "lost" | "continue" | "fled", now: Date): Extra | undefined {
  if (!slot) return undefined;
  return async (tx) => {
    if (slot.take) {
      const until =
        outcome === "won"
          ? new Date(now.getTime() + COMBAT.cityRespawnSeconds * 1000)
          : outcome === "continue"
            ? new Date(now.getTime() + COMBAT.cityBusySeconds * 1000)
            : now;
      await takeAnimal(tx, slot.x, slot.y, slot.slot, now, until);
    } else if (outcome !== "continue") {
      await releaseAnimal(tx, slot.x, slot.y, slot.slot, outcome === "won", now);
    }
  };
}

/** The character as a fighter: own stats plus worn, unbroken gear (a bow only with arrows). */
export function armed(character: Character, hp: number, arrows = 0) {
  const bonus = gearBonus(character.gear, arrows, character);
  const aura = auraNow(character) ?? {};
  const fighter = withClass(
    {
      ...character,
      hp,
      attack: character.attack + bonus.attack + character.buffAttack,
      defense: character.defense + bonus.defense + character.buffDefense,
      agility: character.agility + bonus.agility,
      strength: character.strength + bonus.strength,
      poison: wornPoison(castPoison(character, character.gear)) + bonus.poison,
      accuracy: bonus.accuracy,
      block: bonus.block + (aura.block ?? 0),
      reflect: bonus.reflect + (aura.reflect ?? 0),
      absorb: bonus.absorb,
      critBonus: arrows > 0 && wearsBow(character.gear) ? COMBAT.bowCrit : 0,
    },
    classBonus(character.heroClass, character.mastery),
  );
  // Auras work on top of everything else.
  const atk = 1 + (aura.attack ?? 0) / 100;
  const def = 1 + (aura.defense ?? 0) / 100;
  return {
    ...fighter,
    // Hit chance from strength, agility and accuracy with gear and class, before auras.
    hit: hitChance(fighter.strength, fighter.agility, bonus.accuracy),
    attack: Math.round(fighter.attack * atk),
    strength: Math.round(fighter.strength * atk),
    defense: Math.round(fighter.defense * def),
    agility: Math.round(fighter.agility * def),
  };
}

export async function arrowsLeft(characterId: string) {
  const row = await db.inventoryItem.findUnique({ where: { characterId_item: { characterId, item: "arrow" } } });
  return row?.quantity ?? 0;
}

/** Does this blow shoot an arrow: a worn bow and a plain blow or a battle strike, not a spell. */
export const shootsBow = (character: Pick<Character, "gear">, spell: { kind: string } | null) => (!spell || spell.kind === "strike") && wearsBow(character.gear);

/** A worn bow shoots one arrow per round. Returns a note for the log. Pass the transaction, if there is one. */
export async function shootArrow(character: Pick<Character, "id" | "gear">, arrows: number, tx: Pick<Tx, "inventoryItem"> = db): Promise<string[]> {
  if (!wearsBow(character.gear)) return [];
  if (arrows <= 0) return ["You have no arrows — your bow is useless. Make arrows at the Bowyer's Workshop."];
  await tx.inventoryItem.updateMany({
    where: { characterId: character.id, item: "arrow", quantity: { gt: 0 } },
    data: { quantity: { decrement: 1 } },
  });
  return arrows === 1 ? ["That was your last arrow!"] : [];
}

export function deathData(character: Character, now: Date, log: string[]): CharacterData {
  const death = deathPenalty(character);
  log.push(
    death.xpLost > 0
      ? `You wake up in the Town Square. You lost ${death.xpLost} experience.`
      : "You wake up in the Town Square.",
  );
  if (activePet(character.pet, character.petUntil, now)) log.push("Your pet runs off into the wild.");
  return { xp: death.xp, hp: death.hp, hpUpdatedAt: now, x: death.x, y: death.y, inCity: true, city: CAPITAL, insideMine: null, ringX: null, ringY: null, pet: null, petUntil: null };
}

/** Saves the result of one attack round: win, death or the fight goes on. */
async function settleRound(
  character: Character,
  monster: MonsterKey,
  round: RoundResult,
  hpUpdatedAt: Date,
  now: Date,
  isNewFight: boolean,
  slot: StreetSlot | null,
  spend: CharacterData = {},
  guards: FightGuards = { lastStand: 0, mirror: 0 },
  also?: Extra,
) {
  const log = [...round.log];
  const step = streetStep(slot, round.outcome, now);
  const street: Extra | undefined =
    also || step
      ? async (tx) => {
          if (also) await also(tx);
          if (step) await step(tx);
        }
      : undefined;

  if (round.outcome === "won") {
    const def = MONSTERS[monster];
    const aura = auraNow(character, now) ?? {};
    const worn = gearBonus(character.gear, 1, character);
    // Ripper % (Ring of Fair Balance) raises the whole Ripper: skill, gear and auras.
    const ripper = Math.round((character.ripper + worn.ripper + (aura.ripper ?? 0)) * (1 + worn.ripperPct / 100));
    const drops = rollDrops(monster, serverRng, ripper);
    let found: WildFind | null = null;
    if (!slot) {
      const scroll = rollScroll(def.level, serverRng, ripper);
      if (scroll) drops.push(scroll as (typeof drops)[number]);
      // Anything at most the monster's level may drop too: √Ripper % a kill.
      found = rollWildLoot(def.level, serverRng, ripper);
      if (found && "item" in found) drops.push(found.item as (typeof drops)[number]);
    } else {
      // Street animals: an artifact more often than in the wilds (√Ripper % + 40%), never gear.
      const item = rollCityLoot(def.level, serverRng, ripper);
      if (item) found = { item };
    }
    // One thing a kill at most, the rarest one: a lucky find, else a scroll, else the monster's rarest own drop.
    if (found) drops.splice(0, drops.length, ...("item" in found ? [found.item as (typeof drops)[number]] : []));
    else if (drops.length > 1) {
      const chanceOf = (k: string) => (def as MonsterDef).drops?.find((d) => d.item === k)?.chance ?? 0;
      drops.sort((x, y) => chanceOf(x) - chanceOf(y));
      drops.splice(1);
    }
    // A full bag: new kinds of things and found gear stay on the ground.
    const fit = fitLoot(await bagRoom(character.id), drops, found && "gear" in found ? 1 : 0);
    drops.splice(0, drops.length, ...fit.kept);
    if (found && "item" in found && fit.left.includes(found.item as (typeof drops)[number])) found = null;
    const leftBehind = [...fit.left.map((d) => ITEMS[d].name), ...(found && "gear" in found && !fit.gearFits ? [found.gear.name] : [])];
    if (found && "gear" in found && !fit.gearFits) found = null;
    // Auras and worn things (Knowledge stones, experience words) add their percents together.
    const xp = Math.round(def.xp * (1 + ((aura.xp ?? 0) + wornBoost(character).xp) / 100));
    // Hunting grows after wild kills, like any other skill.
    const huntUp = !slot && character.hunting < HUNTING.maxSkill && serverRng.chance(100 / Math.max(1, character.hunting)) ? character.hunting + 1 : null;
    const huntXp = huntUp ? skillUpXp(huntUp) : 0;
    // Ripper grows slowly, only when something was cut from the kill (in the wilds or on city streets); each next point is harder.
    const dropped = drops.length > 0 || found !== null;
    const ripUp = dropped && serverRng.chance(ripperUpChance(character.ripper)) ? character.ripper + 1 : null;
    const ripXp = ripUp ? skillUpXp(ripUp) : 0;
    const progress = addExperience(character, xp + huntXp + ripXp);
    const rewards = [
      xp > 0 ? `+${xp} experience` : null,
    ].filter(Boolean);
    if (rewards.length) log.push(`${rewards.join(", ")}.`);
    else if (drops.length === 0 && !found) log.push("Nothing useful this time.");
    if (leftBehind.length) log.push(`No room in your bag: ${leftBehind.join(", ")} stays on the ground.`);
    if (huntUp) log.push(`Hunting grows to ${huntUp}! +${huntXp} experience.`);
    if (ripUp) log.push(`Ripper grows to ${ripUp}! +${ripXp} experience.`);
    if (found) log.push(`A lucky find! ${"item" in found ? ITEMS[found.item].name : `${found.gear.name} [${found.gear.power}], level ${found.gear.level}`} falls from the ${def.name}.`);
    const foundGear = found && "gear" in found ? found.gear : null;
    const afterKill: Extra | undefined = foundGear
      ? async (tx) => {
          if (street) await street(tx);
          await tx.gear.create({
            data: {
              ownerId: character.id,
              kind: foundGear.kind,
              name: foundGear.name,
              power: foundGear.power,
              level: foundGear.level,
              durability: foundGear.durability,
              maxDurability: foundGear.durability,
              maker: def.name,
              metals: `Found on a ${def.name}`,
              ...(foundGear.bonus ? { bonus: foundGear.bonus } : {}),
            },
          });
        }
      : street;
    if (progress.levelsGained > 0) {
      log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
    }
    const trial = character.fight?.trial ?? null;
    const scene = trial && isMasteryKey(trial) ? (TRIAL_SCENES[trial] ?? null) : null;
    if (scene) log.push(...scene.win);
    if (trial && isMasteryKey(trial)) log.push(`🏆 You win the trial! Go to ${MASTERIES[trial].trainer.name} to become ${MASTERIES[trial].name}.`);
    const hunt = slot ? null : countKill(character.guildTask, monster);
    if (hunt) log.push(hunt.line);
    const failed = await commit(
      character,
      {
        hp: round.playerHp,
        hpUpdatedAt,
        xp: progress.xp,
        level: progress.level,
        statPoints: progress.statPoints,
        ...(huntUp ? { hunting: huntUp } : {}),
        ...(ripUp ? { ripper: ripUp } : {}),
        ...(trial ? { trialPassed: trial } : {}),
        ...(hunt ? { guildTask: hunt.task } : {}),
        ...(spend as object),
      },
      "delete",
      drops,
      afterKill,
    );
    if (failed) return failed;
    await placeNews(character, [
      `defeats: ${def.name}`,
      ...(found ? [`lucky find: ${"item" in found ? ITEMS[found.item].name : found.gear.name}`] : []),
      ...(huntUp ? [`Hunting grows to ${huntUp}`] : []),
      ...(ripUp ? [`Ripper grows to ${ripUp}`] : []),
      ...(progress.levelsGained > 0 ? [`reaches level ${progress.level}!`] : []),
    ]);
    log.push(...(await progressTutorial(character.id, slot ? "kill_city" : "kill_wild")));
    const loot: Loot[] = [...drops.map((key) => ({ key })), ...(foundGear ? [{ gear: foundGear }] : [])];
    return respond(character.id, now, log, loot, trial && scene ? trial : undefined);
  }

  // Everyone on this place sees the blows, not only the kill.
  const foeName = MONSTERS[monster].name;
  const dealt = character.fight && !isNewFight ? character.fight.monsterHp - round.monsterHp : null;
  if (round.outcome === "lost") {
    await placeNews(character, [`falls to the ${foeName}`]);
    if (character.fight?.trial) log.push("The trial is lost.");
    const failed = await commit(character, { ...(spend as object), ...(deathData(character, now, log) as object) }, "delete", [], street);
    return failed ?? respond(character.id, now, log);
  }

  await placeNews(character, [
    dealt !== null && dealt > 0
      ? `strikes the ${foeName}: ${dealt} damage (${round.monsterHp} left)`
      : `fights the ${foeName} (${round.monsterHp} left)`,
  ]);
  const fight: FightChange = isNewFight
    ? { create: monster, monsterHp: round.monsterHp, tile: slot ?? undefined }
    : { monsterHp: round.monsterHp, ...guards };
  const failed = await commit(character, { ...(spend as object), hp: round.playerHp, hpUpdatedAt }, fight, [], street);
  return failed ?? respond(character.id, now, log);
}

/** Where a door or a hero stands, in words. */
function placeText(inCity: boolean, city: string, x: number, y: number) {
  if (inCity) return isCityKey(city) ? CITY_DEFS[city].name : "a city";
  return `[${Math.abs(y)}${y >= 0 ? "N" : "S"} / ${Math.abs(x)}${x >= 0 ? "E" : "W"}]`;
}

/** The Door: the first cast leaves a door where you stand, the next one takes you back to it and closes it. */
async function castDoor(character: Character, spend: CharacterData, now: Date, name: string) {
  if (character.insideMine) return jsonError("Climb out of the mine first.", 400);
  if (character.ringX !== null) return jsonError("Not on the Proving Grounds field.", 400);
  if (character.doorX === null || character.doorY === null) {
    const failed = await commit(
      character,
      { ...(spend as object), doorX: character.x, doorY: character.y, doorInCity: character.inCity, doorCity: character.city },
      "keep",
    );
    return (
      failed ??
      respond(character.id, now, [
        `${name}: a door of light opens here, ${placeText(character.inCity, character.city, character.x, character.y)}. Go where you like; cast it again to step back through.`,
      ])
    );
  }
  const inCity = character.doorInCity ?? false;
  const city = character.doorCity ?? character.city;
  if (!inCity && character.cityLockUntil && character.cityLockUntil > now) {
    return jsonError("You may not leave a city yet.", 400);
  }
  const failed = await commit(
    character,
    { ...(spend as object), x: character.doorX, y: character.doorY, inCity, city, doorX: null, doorY: null, doorInCity: null, doorCity: null },
    "keep",
  );
  return (
    failed ??
    respond(character.id, now, [`${name}: you step through your door and stand again at ${placeText(inCity, city, character.doorX, character.doorY)}. The door closes.`])
  );
}

/** Last Stand and Mirror, except in a mastery trial: nothing stands between you and its blows. */
function guarded(fight: { monster: string; trial: string | null }, raw: RoundResult, hpBefore: number, g: Guards) {
  if (fight.trial) return { round: raw, guards: { lastStand: 0, mirror: 0 } };
  return guardRound(raw, hpBefore, g, MONSTERS[fight.monster as MonsterKey].name);
}

/** POST /api/fight/cast — { spell }: a spell or a battle strike. Heals also work outside a fight. */
export async function cast(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const key = body.spell;
  if (!isSpellKey(key) || !knownSpells(character).includes(key)) return jsonError("You do not know that spell.", 400);
  const s: SpellDef = SPELLS[key];
  const now = new Date();
  const hp = hpSettle(character, now);

  let spend: CharacterData;
  if (paysStamina(s)) {
    const st = settleStamina(character, now);
    if (st.value < s.cost) return jsonError(`You need ${s.cost} stamina.`, 400);
    spend = { stamina: st.value - s.cost, staminaUpdatedAt: st.updatedAt };
  } else {
    const mana = regenSettle(manaRegen(character), now, manaPeriod(character));
    if (mana.value < s.cost) return jsonError(`You need ${s.cost} mana.`, 400);
    spend = { mana: mana.value - s.cost, manaUpdatedAt: mana.updatedAt };
  }
  const power = heroSpellPower(character, auraNow(character, now)?.magic ?? 0);
  if (s.kind === "aura") {
    // Health is saved first, so a new aura (Regeneration) never counts for the time before it.
    const auraUntil = new Date(now.getTime() + (s.minutes ?? 0) * 60_000);
    const mark = testCastMark(character, key, auraUntil);
    spend = { ...(spend as object), hp: hp.value, hpUpdatedAt: hp.updatedAt, aura: key, auraUntil, ...(mark ? { quests: { push: mark } } : {}) };
  }

  const fight = character.fight;
  if (s.kind === "door") {
    if (fight) return jsonError("Not in a fight.", 400);
    return castDoor(character, spend, now, s.name);
  }
  if (s.kind === "form") {
    // Cast once before a fight; it never heals wounds and does not add up with itself.
    if (fight) return jsonError("A form is taken before a fight, not in one.", 400);
    if (hp.value < character.maxHp) return jsonError("Heal first: a form is taken at full health.", 400);
    const top = hpCeiling(character);
    if (hp.value >= top) return jsonError("The form is already with you in full.", 400);
    const failed = await commit(character, { ...(spend as object), hp: top, hpUpdatedAt: now }, "keep");
    return failed ?? respond(character.id, now, [`${s.name}: +${top - hp.value} health, until it is knocked off you.`]);
  }
  if (!fight || !isMonsterKey(fight.monster)) {
    if (s.kind === "aura") {
      const failed = await commit(character, spend, "keep");
      return failed ?? respond(character.id, now, [`${s.name}: the aura is with you for ${s.minutes} min.`]);
    }
    if (s.kind !== "heal") return jsonError("Save it for a fight.", 400);
    if (hp.value >= character.maxHp) return jsonError("You are not hurt.", 400);
    const amount = Math.min(character.maxHp - hp.value, Math.max(1, Math.round(s.power * power)));
    const failed = await commit(character, { ...(spend as object), hp: hp.value + amount, hpUpdatedAt: hp.updatedAt }, "keep");
    return failed ?? respond(character.id, now, [`${s.name}: you heal ${amount} health.`]);
  }

  const bite = venomBite(fight);
  if (bite.monsterHp === 0) {
    return settleRound(character, fight.monster, { log: bite.log, playerHp: hp.value, monsterHp: 0, outcome: "won" }, hp.updatedAt, now, false, fightSlot(fight));
  }
  const arrows = s.kind === "strike" ? await arrowsLeft(character.id) : 0;
  const raw = castRound(
    { ...armed(character, hp.value, arrows), asleep: fight.sleep > 0, trialBlows: fight.trialBlows },
    s,
    power,
    fight.monster,
    bite.monsterHp,
    serverRng,
    fight.trial ? null : activePet(character.pet, character.petUntil, now),
    summonOf(fight),
  );
  raw.log.unshift(...bite.log);
  if (s.kind === "strike") raw.log.push(...(await shootArrow(character, arrows)));
  const start = {
    lastStand: s.kind === "laststand" ? s.power : fight.lastStand,
    mirror: s.kind === "mirror" ? s.power : fight.mirror,
  };
  const sleep = s.kind === "stun" ? (raw.slept ? (s.wake ?? SPELL_RULES.wake) : fight.sleep) : wakeRoll(fight, raw);
  const { round, guards } = guarded(fight, raw, hp.value, start);
  return settleRound(character, fight.monster, round, hp.updatedAt, now, false, fightSlot(fight), spend, {
    ...guards,
    trialBlows: fight.trialBlows + (raw.struck ? 1 : 0),
    sleep,
    summonTurns: s.kind === "summon" ? s.power : Math.max(0, fight.summonTurns - 1),
    summon: s.kind === "summon" ? key : undefined,
  });
}

/** POST /api/fight/start — attack an animal standing on this city street: { slot }. You strike first. */
/** A thrown poison vial killed the monster: the win, with loot and experience; `use` takes the vial in the same transaction. */
export async function poisonKill(character: Character, log: string[], hp: number, hpUpdatedAt: Date, now: Date, use: Extra) {
  const fight = character.fight;
  if (!fight || !isMonsterKey(fight.monster)) return jsonError("You are not fighting anyone.", 400);
  return settleRound(character, fight.monster, { log, playerHp: hp, monsterHp: 0, outcome: "won" }, hpUpdatedAt, now, false, fightSlot(fight), {}, undefined, use);
}

export async function startCityFight(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are already in a fight.", 400);
  const animals = character.inCity ? cityAnimals(character.x, character.y, character.city) : [];
  const slot = body.slot;
  if (typeof slot !== "number" || !Number.isInteger(slot) || slot < 0 || slot >= animals.length) {
    return jsonError("There is no such animal here.", 400);
  }

  const now = new Date();
  const hp = hpSettle(character, now);
  const monster = animals[slot];
  const arrows = await arrowsLeft(character.id);
  const round = attackRound(armed(character, hp.value, arrows), monster, MONSTERS[monster].hp, serverRng, activePet(character.pet, character.petUntil, now));
  round.log.push(...(await shootArrow(character, arrows)));
  return settleRound(character, monster, round, hp.updatedAt, now, true, {
    x: character.x,
    y: character.y,
    slot,
    take: true,
  });
}

function fightSlot(f: { tileX: number | null; tileY: number | null; slot: number | null }): StreetSlot | null {
  return f.tileX === null || f.tileY === null || f.slot === null ? null : { x: f.tileX, y: f.tileY, slot: f.slot };
}

/** POST /api/fight/attack — one round: you hit, it hits back. */
export async function attack(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  const fight = character.fight;
  if (!fight || !isMonsterKey(fight.monster)) return jsonError("You are not fighting anyone.", 400);

  const now = new Date();
  const hp = hpSettle(character, now);
  const bite = venomBite(fight);
  if (bite.monsterHp === 0) {
    return settleRound(character, fight.monster, { log: bite.log, playerHp: hp.value, monsterHp: 0, outcome: "won" }, hp.updatedAt, now, false, fightSlot(fight));
  }
  const arrows = await arrowsLeft(character.id);
  const raw = attackRound(
    { ...armed(character, hp.value, arrows), asleep: fight.sleep > 0, trialBlows: fight.trialBlows },
    fight.monster,
    bite.monsterHp,
    serverRng,
    fight.trial ? null : activePet(character.pet, character.petUntil, now),
    summonOf(fight),
  );
  raw.log.unshift(...bite.log);
  raw.log.push(...(await shootArrow(character, arrows)));
  const sleep = wakeRoll(fight, raw);
  const { round, guards } = guarded(fight, raw, hp.value, fight);
  return settleRound(character, fight.monster, round, hp.updatedAt, now, false, fightSlot(fight), {}, {
    ...guards,
    trialBlows: fight.trialBlows + (raw.struck ? 1 : 0),
    sleep,
    summonTurns: Math.max(0, fight.summonTurns - 1),
  });
}

/** POST /api/fight/flee — try to run away. */
export async function flee(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  const fight = character.fight;
  if (!fight || !isMonsterKey(fight.monster)) return jsonError("You are not fighting anyone.", 400);

  if (fight.trial) return jsonError("There is no running from the trial.", 400);
  const now = new Date();
  const hp = hpSettle(character, now);
  const round = fleeRound({ ...armed(character, hp.value), asleep: fight.sleep > 0 }, fight.monster, serverRng);
  const log = [...round.log];

  const street = streetStep(fightSlot(fight), round.escaped || round.lost ? "fled" : "continue", now);
  let failed: Response | null;
  if (round.escaped) {
    failed = await commit(character, {}, "delete", [], street);
  } else if (round.lost) {
    failed = await commit(character, deathData(character, now, log), "delete", [], street);
  } else {
    failed = await commit(character, { hp: round.playerHp, hpUpdatedAt: hp.updatedAt }, "keep");
  }
  return failed ?? respond(character.id, now, log);
}

/** POST /api/fight/tame — try to tame the wild monster you are fighting. */
export async function tame(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character } = loaded;
  const fight = character.fight;
  if (!fight || !isMonsterKey(fight.monster)) return jsonError("You are not fighting anyone.", 400);
  if (!canTame(fight.monster)) return jsonError("City animals cannot be tamed.", 400);
  const now = new Date();
  if (activePet(character.pet, character.petUntil, now)) return jsonError("You already have a pet. Let it go first.", 400);

  const m = MONSTERS[fight.monster];
  const hp = hpSettle(character, now);
  const log: string[] = [];
  const data: CharacterData = {};

  if (serverRng.chance(tameChance(character.taming * tameFactor(character.mastery), fight.monster))) {
    const until = petLeavesAt(character.taming, now, fight.monster);
    log.push(`You calm the ${m.name}. It is your pet now and walks beside you.`);
    // The skill grows only when the taming works.
    if (serverRng.chance(skillUpChance(character.taming))) {
      const skill = character.taming + 1;
      const progress = addExperience(character, skillUpXp(skill));
      Object.assign(data, { taming: skill, xp: progress.xp, level: progress.level, statPoints: progress.statPoints });
      log.push(`Taming grows to ${skill}! +${skillUpXp(skill)} experience.`);
      if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}. +${progress.levelsGained * 5} stat points.`);
    }
    const failed = await commit(character, { ...(data as object), pet: fight.monster, petUntil: until }, "delete");
    return failed ?? respond(character.id, now, log);
  }

  // Failed: the monster gets a free blow, unless it sleeps.
  if (fight.sleep > 0) {
    log.unshift(`The ${m.name} will not be tamed.`, `The ${m.name} sleeps on.`);
    const failed = await commit(character, data as CharacterData, "keep");
    return failed ?? respond(character.id, now, log);
  }
  const blow = strike(m, armed(character, hp.value), serverRng);
  const left = Math.max(0, hp.value - blow.damage);
  log.unshift(`The ${m.name} will not be tamed.`, blow.result === "miss" ? `The ${m.name} misses you.` : `The ${m.name} hits you for ${blow.damage}.`);
  if (left === 0) {
    log.push("You fall...");
    const failed = await commit(character, { ...(data as object), ...(deathData(character, now, log) as object) }, "delete");
    return failed ?? respond(character.id, now, log);
  }
  const failed = await commit(character, { ...(data as object), hp: left, hpUpdatedAt: hp.updatedAt }, "keep");
  return failed ?? respond(character.id, now, log);
}

/** POST /api/pet — { action: "release" } lets your pet go. */
export async function petAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (body.action !== "release") return jsonError("Unknown action.", 400);
  if (character.fight) return jsonError("Not during a fight.", 400);
  const failed = await commit(character, { pet: null, petUntil: null }, "keep");
  return failed ?? respond(character.id, new Date(), ["You let your pet go. It runs back into the wild."]);
}
