import "server-only";
import { ITEMS, type ItemKey } from "@/content/items";
import { ARTIFACT_SLOTS, JEWELS, RECIPES, recipeId, type ArtifactSlot } from "@/content/jewels";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { WORN_TEXT, syncLife } from "./equipment";
import { skillUpChance, skillUpXp } from "./gathering";
import { NotEnough, countsText, giveItems, saveCharacter, takeItems, type Tx, BagFull } from "./inventory";
import { canSet, combineChance, gemOf, setStats, meltArtifacts, nextGem, setChance, wearOf, wearRefusal, breakdownOf } from "./jewels";
import { loadAction } from "./load";
import { serverRng } from "./rng";
import { luckyRngFor } from "./luck";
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

const isKey = (k: unknown): k is ItemKey => typeof k === "string" && Object.hasOwn(ITEMS, k);

/** POST /api/jeweller — { action: combine_gems | combine_artifacts | set_gem, item, gearId? }. */
export async function jeweller(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "jeweller")) return jsonError("Go to the Jeweller first.", 400);
  const lucky = await luckyRngFor(character);
  if (body.action === "carve" || body.action === "sign") return runework(character, body);
  if (body.action === "recipe") {
    const r = RECIPES.find((x) => recipeId(x) === body.make);
    if (!r) return jsonError("Unknown recipe.", 400);
    const ok = lucky.chance(combineChance(character.jewelcraft));
    const parts = Object.keys(r.parts);
    const broken = parts[serverRng.int(0, parts.length - 1)];
    const log = ok
      ? [`You set every piece in its place... ${ITEMS[r.make as ItemKey].name} is ready!`]
      : [`Your hand slips: the ${ITEMS[broken as ItemKey].name} breaks. Try again.`];
    const data = ok ? grow(character, "jewelcraft", "Jewelcraft", log) : {};
    try {
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, data);
        // All the parts must be there even when one breaks.
        await takeItems(tx, character.id, r.parts);
        if (ok) await giveItems(tx, character.id, { [r.make]: 1 });
        else await giveItems(tx, character.id, { ...r.parts, [broken]: r.parts[broken] - 1 }, true);
      });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
      if (err instanceof BagFull) return jsonError(err.text, 400);
      if (err instanceof NotEnough) return jsonError(`Not enough ${err.message}.`, 400);
      throw err;
    }
    return Response.json({ character: await loadView(character.id), log });
  }
  if (body.action === "break") {
    if (!isKey(body.item)) return jsonError("Which item?", 400);
    const key = body.item;
    const out = breakdownOf(key, serverRng);
    if (!out) return jsonError("That cannot be broken down.", 400);
    try {
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, {});
        await takeItems(tx, character.id, { [key]: 1 });
        await giveItems(tx, character.id, out);
      });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
      if (err instanceof BagFull) return jsonError(err.text, 400);
      if (err instanceof NotEnough) return jsonError("You have none in your bag (take it off first).", 400);
      throw err;
    }
    const got = Object.entries(out).map(([k, n]) => `${n} ${ITEMS[k as ItemKey].name}`).join(", ");
    return Response.json({ character: await loadView(character.id), log: [`The jeweller prises the ${ITEMS[key].name} apart: ${got}.`] });
  }
  if (!isKey(body.item)) return jsonError("Which item?", 400);
  const item = body.item;
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let take: Partial<Record<ItemKey, number>> = {};
  let give: Partial<Record<ItemKey, number>> = {};
  let gearChange: ((tx: Tx) => Promise<{ count: number }>) | null = null;
  let resync = false;

  if (body.action === "combine_gems") {
    if (!gemOf(item)) return jsonError("Only gems can be combined.", 400);
    const next = nextGem(item);
    if (!next) return jsonError("That stone cannot grow any bigger.", 400);
    if (lucky.chance(combineChance(character.jewelcraft))) {
      take = { [item]: JEWELS.gemsToCombine };
      give = { [next]: 1 };
      log.push(`${JEWELS.gemsToCombine} ${ITEMS[item].name} melt together into a ${ITEMS[next].name}!`);
      data = grow(character, "jewelcraft", "Jewelcraft", log);
    } else {
      // Check you have them all before cracking one.
      const have = await db.inventoryItem.findUnique({ where: { characterId_item: { characterId: character.id, item } } });
      if ((have?.quantity ?? 0) < JEWELS.gemsToCombine) return jsonError(`You need ${JEWELS.gemsToCombine} ${ITEMS[item].name}.`, 400);
      take = { [item]: 1 };
      log.push(`Your hand slips: one ${ITEMS[item].name} cracks. Try again.`);
    }
  } else if (body.action === "combine_artifacts") {
    if (!wearOf(item)) return jsonError("Only rings, bracelets and amulets melt together.", 400);
    const made = meltArtifacts(character.jewelcraft, lucky);
    take = { [item]: JEWELS.artifactsToCombine };
    give = { [made]: 1 };
    log.push(`You melt ${JEWELS.artifactsToCombine} ${ITEMS[item].name} and shape a ${ITEMS[made].name}.`);
    data = grow(character, "jewelcraft", "Jewelcraft", log);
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
      const need = body.action === "combine_gems" ? JEWELS.gemsToCombine : body.action === "combine_artifacts" ? JEWELS.artifactsToCombine : 1;
      return jsonError(`You need ${need} ${ITEMS[item].name}.`, 400);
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
async function runework(character: Loaded, body: Record<string, unknown>) {
  const lucky = await luckyRngFor(character);
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let take: Partial<Record<ItemKey, number>> = {};
  let give: Partial<Record<ItemKey, number>> = {};
  let gearChange: ((tx: Tx) => Promise<{ count: number }>) | null = null;
  let resync = false;

  if (body.action === "carve") {
    if (!isLetter(body.letter)) return jsonError("Which letter?", 400);
    const key = runeKey(body.letter) as ItemKey;
    take = { rune_stone: 1 };
    if (lucky.chance(carveChance(character.jewelcraft, body.letter))) {
      give = { [key]: 1 };
      log.push(`You carve a ${ITEMS[key].name}.`);
      data = grow(character, "jewelcraft", "Jewelcraft", log, character.jewelcraft >= GATHERING.maxSkill ? 0 : RUNECRAFT.carveSkillUp);
    } else {
      log.push("The chisel slips and the rune stone splits in two.");
    }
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
