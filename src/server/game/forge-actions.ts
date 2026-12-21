import "server-only";
import { currentTask } from "@/content/tutorial";
import { progressTutorial } from "./tutorial-progress";
import { CRAFTING, CRAFTS, IMPROVE, GEAR, GEAR_KINDS, MATERIAL_NAME, POISONING, SMITHING, type Craft, type GearKind } from "@/content/smithing";
import { atBuilding } from "./world";
import { CITY } from "@/content/city";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { addExperience } from "./character";
import { NotEnough, countsText, giveItems, saveCharacter, takeItems, BagFull, ensureRoom } from "./inventory";
import { ALL_ORES } from "@/content/smithing";
import { ALCHEMY } from "@/content/alchemy";
import { skillUpChance, skillUpXp } from "./gathering";
import { loadAction } from "./load";
import { serverRng } from "./rng";
import { luckyRngFor } from "./luck";
import {
  arrowsFrom,
  checkMetals,
  checkNuts,
  checkPoisons,
  poisonChance,
  poisonDamage,
  poisonLevel,
  forge,
  forgeChance,
  gearDurability,
  growChance,
  grownPower,
  madeLevel,
  recipeOf,
  improveBlock,
  isGearKind,
  oilStrength,
  powerCap,
  smithSkillUpChance,
  temperChance,
  temperGain,
  upgradeChance,
  upgradedLevel,
  upgradedPower,
  type MetalCounts,
} from "./smithing";
import { Conflict, loadView } from "./view";
import { WORN_TEXT, syncLife } from "./equipment";

const metalsText = (metals: MetalCounts) => countsText(metals);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const MADE: Record<Craft, string> = {
  smithing: "The metal sings under your hammer. You forged",
  tailoring: "Stitch by stitch, it takes shape. You sewed",
  carpentry: "The shavings fly. You carved",
};

/** POST /api/forge — { kind, metals: { copper_ore: 3, ... } } at the forge, the tanner's or the bowyer's.
 *  kind "arrows" at the bowyer's turns wood into arrows. */
export async function forgeGear(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (body.kind === "arrows") return makeArrows(character, body.metals);
  if (body.action === "smelt") {
    if (!atBuilding(character, "smithy")) return jsonError("Smelt it at the Weaponsmith's Forge.", 400);
    if (character.smithing < SMITHING.adamantSkill) return jsonError(`You need Smithing ${SMITHING.adamantSkill}.`, 400);
    try {
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, {});
        await takeItems(tx, character.id, Object.fromEntries(ALL_ORES.map((k) => [k, 1])));
        await giveItems(tx, character.id, { adamant_ingot: 1 });
      });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
      if (err instanceof BagFull) return jsonError(err.text, 400);
      if (err instanceof NotEnough) return jsonError(`You need one of every ore: no ${err.message}.`, 400);
      throw err;
    }
    return Response.json({ character: await loadView(character.id), log: ["Twenty ores melt into one black, gleaming ingot. You made an Adamant Ingot!"] });
  }
  if (!isGearKind(body.kind)) return jsonError("What do you want to make?", 400);
  const kind = body.kind;
  const craft = GEAR[kind].craft;
  if (!atBuilding(character, CRAFTS[craft].building)) return jsonError(`That is made at the ${CRAFT_PLACE[craft]}.`, 400);
  const check = checkMetals(kind, body.metals);
  if (!check.ok) return jsonError(check.reason, 400);

  // On the guide's forge task the old smith guides your hand: the first piece always works.
  const guided = craft === "smithing" && currentTask(character.tutorialStep)?.event === "forge";
  const rng = guided ? { int: serverRng.int, chance: () => true } : await luckyRngFor(character);
  const result = forge(kind, character[craft], check.count, check.power, rng);
  const log: string[] = guided ? ["The old smith stands beside you and guides your hammer."] : [];
  let skill = character[craft];
  let progress = { xp: character.xp, level: character.level, statPoints: character.statPoints, levelsGained: 0 };
  if (result.ok) {
    log.push(`${MADE[craft]} a ${result.name}: ${GEAR[kind].stat} +${result.power}, level ${result.level}.`);
    if (result.skillUp) {
      skill += 1;
      const xp = skill * SMITHING.xpPerSkillPoint;
      progress = addExperience(character, xp);
      log.push(`${CRAFTS[craft].skillName} grows to ${skill}! +${xp} experience.`);
      if (progress.levelsGained > 0) log.push(`Level up! You are now level ${progress.level}.`);
    }
  } else {
    log.push(CRAFTS[craft].failed);
  }

  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: { [craft]: skill, xp: progress.xp, level: progress.level, statPoints: progress.statPoints, version: { increment: 1 } },
      });
      if (updated.count !== 1) throw new Conflict();
      await takeItems(tx, character.id, check.metals);
      if (result.ok) {
        await ensureRoom(tx, character.id, 1);
        await tx.gear.create({
          data: {
            ownerId: character.id,
            kind,
            name: result.name,
            power: result.power,
            level: result.level,
            durability: result.durability,
            maxDurability: result.durability,
            maker: character.name,
            metals: metalsText(check.metals),
            recipe: check.metals,
            basePower: result.power,
            baseLevel: result.level,
          },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`Not enough ${err.message} in your bag.`, 400);
    throw err;
  }
  if (result.ok && craft === "smithing") log.push(...(await progressTutorial(character.id, "forge")));
  return Response.json({ character: await loadView(character.id), log });
}

const CRAFT_PLACE: Record<Craft, string> = {
  smithing: "Weaponsmith's Forge",
  tailoring: "Tanner's Workshop",
  carpentry: "Bowyer's Workshop",
};

/** Wood → arrows at the bowyer's. */
async function makeArrows(character: Awaited<ReturnType<typeof loadAction>>["character"] & object, input: unknown) {
  if (!atBuilding(character, "carpenter")) return jsonError("Arrows are made at the Bowyer's Workshop.", 400);
  const check = checkMetals("bow", input);
  if (!check.ok) return jsonError(check.reason, 400);
  if (check.count > CRAFTING.maxArrowsWood) return jsonError(`At most ${CRAFTING.maxArrowsWood} pieces of wood for arrows.`, 400);
  const ok = (await luckyRngFor(character)).chance(forgeChance(character.carpentry, check.count));
  const arrows = arrowsFrom(check.power);
  const log = [ok ? `You fletch ${arrows} arrows.` : CRAFTS.carpentry.failed];
  let skill = character.carpentry;
  let progress = { xp: character.xp, level: character.level, statPoints: character.statPoints, levelsGained: 0 };
  if (ok && serverRng.chance(smithSkillUpChance(skill, check.count))) {
    skill += 1;
    const xp = skill * SMITHING.xpPerSkillPoint;
    progress = addExperience(character, xp);
    log.push(`Carpentry grows to ${skill}! +${xp} experience.`);
  }
  try {
    await db.$transaction(async (tx) => {
      const updated = await tx.character.updateMany({
        where: { id: character.id, version: character.version },
        data: { carpentry: skill, xp: progress.xp, level: progress.level, statPoints: progress.statPoints, version: { increment: 1 } },
      });
      if (updated.count !== 1) throw new Conflict();
      await takeItems(tx, character.id, check.metals);
      if (ok) {
        await tx.inventoryItem.upsert({
          where: { characterId_item: { characterId: character.id, item: "arrow" } },
          create: { characterId: character.id, item: "arrow", quantity: arrows },
          update: { quantity: { increment: arrows } },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`Not enough ${err.message} in your bag.`, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log });
}

/** POST /api/gear — { action: "equip" | "unequip" | "repair", id, metals? }. */
export async function changeGear(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("Not in the middle of a fight!", 400);
  if (typeof body.id !== "string") return jsonError("Which piece?", 400);
  const lucky = await luckyRngFor(character);
  const piece = await db.gear.findFirst({ where: { id: body.id, ownerId: character.id, stored: null } });
  if (!piece || !isGearKind(piece.kind)) return jsonError("You do not have that.", 404);
  if (piece.listed) return jsonError("It is on sale at the market. Take it back first.", 400);
  if (piece.equipped && (body.action === "upgrade" || body.action === "temper" || body.action === "poison"))
    return jsonError(WORN_TEXT, 400);

  let log: string;
  let extra: string[] = [];
  try {
    if (body.action === "equip") {
      if (piece.level > character.level) return jsonError(`You can wear it from level ${piece.level}.`, 400);
      if (piece.durability <= 0) return jsonError("It is broken. Repair it at the forge first.", 400);
      const sameSlot = GEAR_KINDS.filter((k) => GEAR[k].slot === GEAR[piece.kind as GearKind].slot);
      await db.$transaction([
        db.gear.updateMany({ where: { ownerId: character.id, kind: { in: sameSlot }, equipped: true }, data: { equipped: false } }),
        db.gear.update({ where: { id: piece.id }, data: { equipped: true } }),
      ]);
      await db.$transaction((tx) => syncLife(tx, character.id));
      log = `You put on the ${piece.name}.`;
      extra = await progressTutorial(character.id, "wear");
    } else if (body.action === "unequip") {
      await db.gear.update({ where: { id: piece.id }, data: { equipped: false } });
      await db.$transaction((tx) => syncLife(tx, character.id));
      log = `You take off the ${piece.name}.`;
    } else if (body.action === "rename") {
      if (!atBuilding(character, "engraver")) return jsonError("Names are cut at the Engraver's Workshop.", 400);
      if (piece.title) return jsonError(`It already has a name: «${piece.title}». A name is given only once.`, 400);
      const title = typeof body.title === "string" ? body.title.trim().replace(/\s+/g, " ") : "";
      if (!/^[A-Za-z0-9][A-Za-z0-9 '\-]{1,23}$/.test(title)) return jsonError("A name is 2–24 English letters, digits, spaces, ' or -.", 400);
      if (character.gold < CITY.nameGold) return jsonError(`A name costs ${CITY.nameGold} gold.`, 400);
      await db.$transaction(async (tx) => {
        const paid = await tx.character.updateMany({ where: { id: character.id, gold: { gte: CITY.nameGold } }, data: { gold: { decrement: CITY.nameGold } } });
        if (paid.count !== 1) throw new Conflict();
        const named = await tx.gear.updateMany({ where: { id: piece.id, title: null }, data: { title } });
        if (named.count !== 1) throw new Conflict();
      });
      log = `The engraver cuts «${title}» into the ${piece.name}. (−${CITY.nameGold} gold)`;
    } else if (body.action === "repair") {
      const craft = GEAR[piece.kind].craft;
      if (!atBuilding(character, CRAFTS[craft].building)) return jsonError(`Repair it at the ${CRAFT_PLACE[craft]}.`, 400);
      if (piece.durability >= piece.maxDurability) return jsonError("It is as good as new.", 400);
      const check = checkMetals(piece.kind, body.metals);
      if (!check.ok) return jsonError(check.reason, 400);
      const durability = Math.min(piece.maxDurability, piece.durability + check.power * SMITHING.repairPerPower);
      await db.$transaction(async (tx) => {
        await takeItems(tx, character.id, check.metals);
        const done = await tx.gear.updateMany({ where: { id: piece.id, durability: piece.durability }, data: { durability } });
        if (done.count !== 1) throw new Conflict();
      });
      log = `You hammer out the dents: ${piece.name} ${durability}/${piece.maxDurability}.`;
    } else if (body.action === "upgrade") {
      const craft = GEAR[piece.kind].craft;
      if (!atBuilding(character, CRAFTS[craft].building)) return jsonError(`Upgrade it at the ${CRAFT_PLACE[craft]}.`, 400);
      if (!IMPROVE.upgradeCrafts.includes(craft)) return await growPiece(character, { ...piece, kind: piece.kind }, body.metals, lucky);
      const why = improveBlock({ ...piece, kind: piece.kind }, "upgrade");
      if (why) return jsonError(why, 400);
      const check = checkMetals(piece.kind, body.metals);
      if (!check.ok) return jsonError(check.reason, 400);
      const skill = character[craft];
      let data: Record<string, unknown> = {};
      let change: Record<string, unknown> | null = null;
      if (lucky.chance(upgradeChance(skill, check.count))) {
        const power = upgradedPower(piece.kind, piece.power, check.power);
        const grow = gearDurability(power) - gearDurability(piece.power);
        change = {
          power,
          grade: piece.grade + 1,
          level: upgradedLevel({ ...piece, kind: piece.kind }, power),
          maxDurability: piece.maxDurability + grow,
          durability: piece.durability + grow,
        };
        log = `Upgrade ${piece.grade + 1}: ${piece.name}. ${cap(GEAR[piece.kind].stat)} ${piece.power} → ${power}, level ${change.level}.`;
        if (serverRng.chance(smithSkillUpChance(skill, check.count))) {
          const xp = (skill + 1) * SMITHING.xpPerSkillPoint;
          const p = addExperience(character, xp);
          data = { [craft]: skill + 1, xp: p.xp, level: p.level, statPoints: p.statPoints };
          extra.push(`${CRAFTS[craft].skillName} grows to ${skill + 1}! +${xp} experience.`);
          if (p.levelsGained > 0) extra.push(`Level up! You are now level ${p.level}.`);
        }
      } else {
        log = `The new ${MATERIAL_NAME[GEAR[piece.kind].metal]} will not hold. It is wasted; the ${piece.name} is unharmed.`;
      }
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, data);
        await takeItems(tx, character.id, check.metals);
        if (change) {
          const done = await tx.gear.updateMany({ where: { id: piece.id, grade: piece.grade, power: piece.power }, data: change });
          if (done.count !== 1) throw new Conflict();
        }
      });
    } else if (body.action === "poison") {
      if (!atBuilding(character, "alchemist")) return jsonError("Poison it at the Alchemist's Lab.", 400);
      if (!POISONING.kinds.includes(piece.kind)) return jsonError("Only weapons, bows, staves and gloves take poison.", 400);
      if (piece.poison > 0) return jsonError("It is already poisoned.", 400);
      const herbs = checkPoisons(body.herbs);
      if (!herbs.ok) return jsonError(herbs.reason, 400);
      let data: Record<string, unknown> = {};
      let done = false;
      if (lucky.chance(poisonChance(character.alchemy, herbs.strength))) {
        done = true;
        const level = piece.level + poisonLevel(herbs.strength);
        log = `You coat the ${piece.name} with poison (strength ${herbs.strength}). Each blow will burn for ${poisonDamage(herbs.strength)}. Level ${level}.`;
        // As in the old game, a good poisoning trains the weaponsmith, not the alchemist.
        if (serverRng.chance(skillUpChance(character.smithing, SMITHING.maxSkill))) {
          const xp = skillUpXp(character.smithing + 1);
          const p = addExperience(character, xp);
          data = { smithing: character.smithing + 1, xp: p.xp, level: p.level, statPoints: p.statPoints };
          extra.push(`Smithing grows to ${character.smithing + 1}! +${xp} experience.`);
          if (p.levelsGained > 0) extra.push(`Level up! You are now level ${p.level}.`);
        }
      } else {
        log = `The poison dries to useless dust. The ${piece.name} is clean as before.`;
      }
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, data);
        await takeItems(tx, character.id, herbs.counts);
        if (done) {
          const ok = await tx.gear.updateMany({
            where: { id: piece.id, poison: 0 },
            data: { poison: herbs.strength, level: piece.level + poisonLevel(herbs.strength) },
          });
          if (ok.count !== 1) throw new Conflict();
        }
      });
    } else if (body.action === "temper") {
      if (!atBuilding(character, "alchemist")) return jsonError("Temper it at the Alchemist's Lab.", 400);
      const why = improveBlock({ ...piece, kind: piece.kind }, "temper");
      if (why) return jsonError(why, 400);
      const nuts = checkNuts(body.nuts);
      if (!nuts.ok) return jsonError(nuts.reason, 400);
      const oil = oilStrength(nuts.sum);
      const skill = character[GEAR[piece.kind].craft];
      let data: Record<string, unknown> = {};
      let power: number | null = null;
      if (lucky.chance(temperChance(skill, character.alchemy, piece.power, oil))) {
        power = Math.min(powerCap(piece.kind), piece.power + temperGain(piece.kind, oil));
        log = `You rub hot oil (strength ${oil}) into the ${piece.name}: ${GEAR[piece.kind].stat} ${piece.power} → ${power}. Its level stays ${piece.level}.`;
        if (serverRng.chance(skillUpChance(character.alchemy, ALCHEMY.maxSkill))) {
          const xp = skillUpXp(character.alchemy + 1);
          const p = addExperience(character, xp);
          data = { alchemy: character.alchemy + 1, xp: p.xp, level: p.level, statPoints: p.statPoints };
          extra.push(`Alchemy grows to ${character.alchemy + 1}! +${xp} experience.`);
          if (p.levelsGained > 0) extra.push(`Level up! You are now level ${p.level}.`);
        }
      } else {
        log = `The oil smokes and burns away. The ${piece.name} is unharmed.`;
      }
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, character, data);
        await takeItems(tx, character.id, nuts.counts);
        if (power !== null) {
          const done = await tx.gear.updateMany({
            where: { id: piece.id, tempered: piece.tempered, power: piece.power },
            data: { power, tempered: piece.tempered + 1 },
          });
          if (done.count !== 1) throw new Conflict();
        }
      });
    } else {
      return jsonError("Unknown action.", 400);
    }
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    if (err instanceof NotEnough) return jsonError(`Not enough ${err.message} in your bag.`, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log: [log, ...extra] });
}

/** Forged and sewn gear grows with any materials of its kind (any pelts, any attack or defense ores): they add
 *  the power they would give a new piece, and the level follows the whole power (power / 10, up) on top of gems, runes and poison.
 *  The first upgrade has the making chance, each next −35% of the one before, never under 10%; at most IMPROVE.growGrades. */
async function growPiece(
  character: Awaited<ReturnType<typeof loadAction>>["character"] & object,
  piece: { id: string; kind: GearKind; name: string; power: number; level: number; grade: number; recipe: unknown; durability: number; maxDurability: number },
  input: unknown,
  lucky: Awaited<ReturnType<typeof luckyRngFor>>,
) {
  const craft = GEAR[piece.kind].craft;
  // Only gear made at a workshop since the recipe was kept can grow; found gear and older pieces cannot.
  if (!recipeOf(piece.recipe)) return jsonError("Only gear made at a workshop can be upgraded.", 400);
  if (piece.grade >= IMPROVE.growGrades) return jsonError(`At most ${IMPROVE.growGrades} upgrades.`, 400);
  const check = checkMetals(piece.kind, input);
  if (!check.ok) return jsonError(check.reason, 400);
  const skill = character[craft];
  const log: string[] = [];
  let data: Record<string, unknown> = {};
  let change: { power: number; level: number; grade: number; maxDurability: number; durability: number } | null = null;
  if (lucky.chance(growChance(skill, check.count, piece.grade))) {
    const power = grownPower(piece.kind, piece.power, check.power);
    const level = piece.level + madeLevel(piece.kind, power) - madeLevel(piece.kind, piece.power);
    const grow = gearDurability(power) - gearDurability(piece.power);
    change = { power, level, grade: piece.grade + 1, maxDurability: piece.maxDurability + grow, durability: piece.durability + grow };
    log.push(`Upgrade ${change.grade}: ${piece.name}. ${cap(GEAR[piece.kind].stat)} ${piece.power} → ${power}, level ${level}.`);
    if (serverRng.chance(smithSkillUpChance(skill, check.count))) {
      const xp = (skill + 1) * SMITHING.xpPerSkillPoint;
      const p = addExperience(character, xp);
      data = { [craft]: skill + 1, xp: p.xp, level: p.level, statPoints: p.statPoints };
      log.push(`${CRAFTS[craft].skillName} grows to ${skill + 1}! +${xp} experience.`);
      if (p.levelsGained > 0) log.push(`Level up! You are now level ${p.level}.`);
    }
  } else {
    log.push(`The new ${MATERIAL_NAME[GEAR[piece.kind].metal]} will not hold. It is wasted; the ${piece.name} is unharmed.`);
  }
  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await takeItems(tx, character.id, check.metals);
      if (change) {
        const done = await tx.gear.updateMany({ where: { id: piece.id, grade: piece.grade, power: piece.power }, data: change });
        if (done.count !== 1) throw new Conflict();
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof NotEnough) return jsonError(`Not enough ${err.message} in your bag.`, 400);
    throw err;
  }
  return Response.json({ character: await loadView(character.id), log });
}
