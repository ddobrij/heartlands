import "server-only";
import { ITEMS, type ItemKey } from "@/content/items";
import { ARTIFACT_SLOTS, JEWELS, type ArtifactSlot, type Recipe } from "@/content/jewels";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { WORN_TEXT, syncLife } from "./equipment";
import { skillUpChance, skillUpXp } from "./gathering";
import { NotEnough, countsText, giveItems, saveCharacter, takeItems, type Counts, type Tx, BagFull } from "./inventory";
import { ONE_OF_A_KIND, canSet, combineChance, gemOf, setStats, meltArtifacts, readTries, setChance, tableWork, wearOf, wearRefusal, breakdownOf } from "./jewels";
import { loadAction } from "./load";
import { serverRng } from "./rng";
import { luckyRngFor, luckyTriesFor } from "./luck";
import { boosted, canSign, carveChance, isLetter, runesFor, setSkillUpChance, signChance, signLevel, signSkillUpChance, signatureOf, sigFor, titleWord } from "./runes";
import { RUNECRAFT, runeKey } from "@/content/runes";
import { GATHERING } from "@/content/gathering";
import { Conflict, loadView } from "./view";
import { atBuilding } from "./world";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadAction>>["character"]>;

/** Skill-up after a good piece of work: the new skill, xp data and log lines. */
function grow(character: Loaded, field: "jewelcraft" | "enchanting", label: string, log: string[], chance = skillUpChance(character[field])) {
  const skill = character[field];
  if (!serverRng.chance(chance)) return {};
  const xp = skillUpXp(skill + 1);
  const p = addExperience(character, xp);
  log.push(`${label} grows to ${skill + 1}! +${xp} experience.`);
  if (p.levelsGained > 0) log.push(`Level up! You are now level ${p.level}. +${p.levelsGained * 5} stat points.`);
  return { [field]: skill + 1, xp: p.xp, level: p.level, statPoints: p.statPoints };
}

/** The same for several tries in a row: skill, experience and level carry over from try to try. */
function grower(character: Loaded, field: "jewelcraft" | "enchanting", label: string, log: string[]) {
  let data: Record<string, number> = {};
  return {
    skill: () => data[field] ?? character[field],
    grow: (chance?: number) => {
      data = { ...data, ...grow({ ...character, ...data }, field, label, log, chance) } as Record<string, number>;
    },
    data: () => data,
  };
}

const add = (to: Counts, item: ItemKey, n = 1) => {
  to[item] = (to[item] ?? 0) + n;
};
const times = (counts: Record<string, number>, n: number) => Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v * n])) as Counts;

const isKey = (k: unknown): k is ItemKey => typeof k === "string" && Object.hasOwn(ITEMS, k);

/**
 * Work at the table, one or many tries: good ones use up all the parts, a failed one breaks a single part
 * picked at random. All the parts for all the tries must be in the bag, even when most of them stay whole.
 */
async function workAtTable(character: Loaded, r: Recipe, tries: number) {
  const lucky = await luckyTriesFor(character);
  const grown: string[] = [];
  const skill = grower(character, "jewelcraft", "Jewelcraft", grown);
  const parts = Object.keys(r.parts) as ItemKey[];
  const made = ITEMS[r.make as ItemKey].name;
  const back: Counts = {};
  const broken: Counts = {};
  let good = 0;
  for (let i = 0; i < tries; i++) {
    if (lucky.chance(combineChance(skill.skill()))) {
      good++;
      skill.grow();
      continue;
    }
    const lost = parts[serverRng.int(0, parts.length - 1)];
    add(broken, lost);
    for (const k of parts) add(back, k, r.parts[k] - (k === lost ? 1 : 0));
  }
  const log: string[] = [];
  if (tries > 1) {
    log.push(`${made}: ${good} of ${tries} tries worked.`);
    if (good < tries) log.push(`Broken: ${countsText(broken)}.`);
  } else if (gemOf(r.make)) {
    const from = ITEMS[parts[0]].name;
    log.push(good ? `${r.parts[parts[0]]} ${from} melt together into a ${made}!` : `Your hand slips: one ${from} cracks. Try again.`);
  } else {
    log.push(good ? `You set every piece in its place... ${made} is ready!` : `Your hand slips: the ${countsText(broken).replace(/^1 /, "")} breaks. Try again.`);
  }
  log.push(...grown);
  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, skill.data());
      await takeItems(tx, character.id, times(r.parts, tries));
      // What stayed whole goes back first; it was in the bag a moment ago, so it always fits.
      await giveItems(tx, character.id, back, true);
      if (good) await giveItems(tx, character.id, { [r.make]: good });
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`Not enough ${err.message}.`, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log });
}

/** POST /api/jeweller — { action: recipe, make, times? } | { action: combine_artifacts | break, item, times? } | { action: set_gem, item, gearId } | carve | sign. */
export async function jeweller(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "jeweller")) return jsonError("Go to the Jeweller first.", 400);
  const tries = readTries(body.times);
  if (!tries) return jsonError("How many?", 400);
  if (body.action === "carve" || body.action === "sign") return runework(character, body, tries);
  if (body.action === "recipe") {
    const r = tableWork(body.make);
    return r ? workAtTable(character, r, tries) : jsonError("Unknown recipe.", 400);
  }
  if (body.action === "combine_gems") {
    // Pages opened before the table was made still ask this way.
    if (!isKey(body.item) || !gemOf(body.item)) return jsonError("Only gems can be combined.", 400);
    const r = tableWork(`grow_${body.item}`);
    return r ? workAtTable(character, r, tries) : jsonError("That stone cannot grow any bigger.", 400);
  }
  if (body.action === "break") {
    if (!isKey(body.item)) return jsonError("Which item?", 400);
    const key = body.item;
    const out: Counts = {};
    for (let i = 0; i < tries; i++) {
      const one = breakdownOf(key, serverRng);
      if (!one) return jsonError("That cannot be broken down.", 400);
      for (const [k, n] of Object.entries(one)) add(out, k as ItemKey, n);
    }
    try {
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, {});
        await takeItems(tx, character.id, { [key]: tries });
        await giveItems(tx, character.id, out);
      });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
      if (err instanceof BagFull) return jsonError(err.text, 400);
      if (err instanceof NotEnough) return jsonError("You have none in your bag (take it off first).", 400);
      throw err;
    }
    const got = countsText(out);
    const line = tries > 1 ? `Taken apart: ${tries} ${ITEMS[key].name}. You get: ${got}.` : `The jeweller prises the ${ITEMS[key].name} apart: ${got}.`;
    return Response.json({ character: await loadView(character.id), log: [line] });
  }
  if (!isKey(body.item)) return jsonError("Which item?", 400);
  const item = body.item;
  const lucky = await luckyRngFor(character);
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let take: Counts = {};
  const give: Counts = {};
  let gearChange: ((tx: Tx) => Promise<{ count: number }>) | null = null;
  let resync = false;

  if (body.action === "combine_artifacts") {
    if (!wearOf(item) || ONE_OF_A_KIND.includes(item)) return jsonError("Only rings, bracelets and amulets melt together.", 400);
    const grown: string[] = [];
    const skill = grower(character, "jewelcraft", "Jewelcraft", grown);
    for (let i = 0; i < tries; i++) {
      add(give, meltArtifacts(skill.skill(), lucky));
      skill.grow();
    }
    take = { [item]: JEWELS.artifactsToCombine * tries };
    log.push(
      tries > 1
        ? `Melted: ${take[item]} ${ITEMS[item].name}. You get: ${countsText(give)}.`
        : `You melt ${JEWELS.artifactsToCombine} ${ITEMS[item].name} and shape a ${ITEMS[Object.keys(give)[0] as ItemKey].name}.`,
      ...grown,
    );
    data = skill.data();
  } else if (body.action === "set_gem") {
    const stats = setStats(item);
    if (!stats) return jsonError("That cannot be set into gear.", 400);
    if (typeof body.gearId !== "string") return jsonError("Into which piece?", 400);
    const piece = await db.gear.findFirst({ where: { id: body.gearId, ownerId: character.id, stored: null } });
    if (!piece) return jsonError("You do not have that.", 404);
    if (piece.listed) return jsonError("It is on sale at the market.", 400);
    if (piece.equipped) return jsonError(WORN_TEXT, 400);
    const why = canSet(piece.gems, item, piece.signature);
    if (why) return jsonError(why, 400);
    take = { [item]: 1 };
    if (lucky.chance(setChance(character.enchanting, stats.level))) {
      log.push(`The ${ITEMS[item].name} clicks into the ${piece.name}: ${stats.stat} +${stats.bonus}, level ${piece.level + stats.level}.`);
      gearChange = (tx) =>
        tx.gear.updateMany({
          where: { id: piece.id, gems: { isEmpty: true }, signature: null },
          data: { gems: [...piece.gems, item], level: piece.level + stats.level, gemmedBy: character.name },
        });
      resync = piece.equipped;
      data = grow(character, "enchanting", "Enchanting", log, setSkillUpChance(character.enchanting, stats.level));
    } else {
      log.push(`The ${ITEMS[item].name} slips and shatters. The ${piece.name} is unharmed.`);
    }
  } else {
    return jsonError("Unknown action.", 400);
  }

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await takeItems(tx, character.id, take);
      await giveItems(tx, character.id, give);
      if (gearChange) {
        const done = await gearChange(tx);
        if (done.count !== 1) throw new Conflict();
      }
      if (resync) await syncLife(tx, character.id);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) {
      return jsonError(`You need ${take[item] ?? 1} ${ITEMS[item].name}.`, 400);
    }
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log });
}

/** POST /api/artifact — { action: "wear", item } or { action: "remove", slot }. Anywhere, not in a fight. */
export async function artifact(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("Not in the middle of a fight!", 400);
  let slot: ArtifactSlot;
  let log: string;
  let take: Partial<Record<ItemKey, number>> = {};
  const give: Partial<Record<ItemKey, number>> = {};
  let value: string | null = null;

  const isSlot = (v: unknown): v is ArtifactSlot => typeof v === "string" && (ARTIFACT_SLOTS as string[]).includes(v);
  if (body.action === "wear") {
    if (!isKey(body.item)) return jsonError("Which item?", 400);
    // Into the slot asked for, or the first free one.
    const free = ARTIFACT_SLOTS.find((x) => !character[x]);
    if (body.slot !== undefined && !isSlot(body.slot)) return jsonError("Which slot?", 400);
    const where = isSlot(body.slot) ? body.slot : free;
    if (!where) return jsonError("All three artifact slots are taken. Take one off first.", 400);
    const why = wearRefusal(character, where, body.item, character.level);
    if (why) return jsonError(why, 400);
    slot = where;
    take = { [body.item]: 1 };
    value = body.item;
    log = `You put on the ${ITEMS[body.item].name}.`;
  } else if (body.action === "remove") {
    if (!isSlot(body.slot)) return jsonError("Which one?", 400);
    slot = body.slot;
    if (!character[slot]) return jsonError("Nothing is worn there.", 400);
    log = `You take off the ${ITEMS[character[slot] as ItemKey]?.name ?? "artifact"}.`;
  } else {
    return jsonError("Unknown action.", 400);
  }
  const old = character[slot];
  if (old && isKey(old)) give[old] = 1;

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, { [slot]: value });
      await takeItems(tx, character.id, take);
      await giveItems(tx, character.id, give);
      await syncLife(tx, character.id);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError("It is not in your bag.", 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log: [log] });
}

/** Carve a letter-rune from a rune stone, or sign a clean piece with a word. */
async function runework(character: Loaded, body: Record<string, unknown>, tries: number) {
  const lucky = await luckyTriesFor(character);
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let take: Partial<Record<ItemKey, number>> = {};
  let give: Partial<Record<ItemKey, number>> = {};
  let gearChange: ((tx: Tx) => Promise<{ count: number }>) | null = null;
  let resync = false;

  if (body.action === "carve") {
    if (!isLetter(body.letter)) return jsonError("Which letter?", 400);
    const key = runeKey(body.letter) as ItemKey;
    take = { rune_stone: tries };
    const grown: string[] = [];
    const skill = grower(character, "jewelcraft", "Jewelcraft", grown);
    let good = 0;
    for (let i = 0; i < tries; i++) {
      if (!lucky.chance(carveChance(skill.skill(), body.letter))) continue;
      good++;
      skill.grow(skill.skill() >= GATHERING.maxSkill ? 0 : RUNECRAFT.carveSkillUp);
    }
    if (good) give = { [key]: good };
    if (tries > 1) log.push(`${ITEMS[key].name}: ${good} of ${tries} tries worked.`);
    else log.push(good ? `You carve a ${ITEMS[key].name}.` : "The chisel slips and the rune stone splits in two.");
    log.push(...grown);
    data = skill.data();
  } else {
    const sig = signatureOf(typeof body.word === "string" ? body.word : null);
    if (!sig) return jsonError("Unknown signature.", 400);
    if (typeof body.gearId !== "string") return jsonError("Which piece?", 400);
    const piece = await db.gear.findFirst({ where: { id: body.gearId, ownerId: character.id, stored: null } });
    if (!piece) return jsonError("You do not have that.", 404);
    if (piece.listed) return jsonError("It is on sale at the market.", 400);
    if (piece.equipped) return jsonError(WORN_TEXT, 400);
    const why = canSign(piece, sig);
    if (why) return jsonError(why, 400);
    if (!sigFor(sig, character)) return jsonError("Only a hero of that class can sign this word.", 400);
    take = runesFor(sig.word);
    if (lucky.chance(signChance(character.enchanting, sig.word))) {
      const name = sig.cls ? titleWord(sig.word) : `${piece.name} of ${titleWord(sig.word)}`;
      const power = boosted(piece.power, sig);
      const level = piece.level + signLevel(sig.word);
      log.push(`The runes flare and sink into the metal: ${name}! Power ${piece.power} → ${power}, level ${level}.`);
      gearChange = (tx) =>
        tx.gear.updateMany({
          where: { id: piece.id, signature: null, gems: { isEmpty: true } },
          data: { name, power, level, signature: sig.word, signedBy: character.name },
        });
      resync = piece.equipped;
      data = grow(character, "enchanting", "Enchanting", log, signSkillUpChance(character.enchanting, sig.word));
    } else {
      log.push("The runes crumble to dust. The piece is unharmed.");
    }
  }

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await takeItems(tx, character.id, take);
      await giveItems(tx, character.id, give);
      if (gearChange && (await gearChange(tx)).count !== 1) throw new Conflict();
      if (resync) await syncLife(tx, character.id);
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`You need: ${countsText(take)}.`, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log });
}
