import "server-only";
import { heroSpellPower } from "./smithing";
import { CRIER } from "@/content/arena";
import { CASTLES, CASTLE_KEYS, GUARDS, SIEGE, castleAt, castleHp, castleLuck, guardOf, guardPrice, guardsOn, nextSiege, siegeNow, type CastleKey } from "@/content/castles";
import { MONSTERS } from "@/content/monsters";
import { clanRoom, mayInvite, rankOf } from "@/content/clans";
import { SPELLS, duelSpell, isSpellKey, knownSpells, paysStamina, type SpellDef } from "@/content/spells";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { hpSettle, manaPeriod, manaRegen } from "./character-view";
import { attackRound, castRound } from "./combat";
import { armed, arrowsLeft, deathData, shootArrow, shootsBow } from "./fight-actions";
import { saveCharacter, type Tx } from "./inventory";
import { loadAction } from "./load";
import { clanLuck } from "./luck";
import { regenSettle } from "./regen";
import { serverRng } from "./rng";

import { activePet } from "./taming";
import { Conflict, loadView } from "./view";
import { settleStamina } from "./world";

type Loaded = Exclude<Awaited<ReturnType<typeof loadAction>>, { error: Response }>;
type Character = Loaded["character"];

/** Thrown inside a transaction with a message for the player. */
class Refuse extends Error {}

const castleHere = (c: { inCity: boolean; insideMine: string | null; x: number; y: number }) =>
  c.inCity || c.insideMine ? null : castleAt(c.x, c.y);

/** The castle row; a new siege mends the gate and the citadel and puts the hired guards at the gate. */
async function castleNow(key: CastleKey, now: Date) {
  const full = castleHp(key);
  const row = await db.castle.upsert({ where: { key }, create: { key, gateHp: full, citadelHp: full }, update: {} });
  const siege = siegeNow(now);
  if (siege && (!row.siegeAt || row.siegeAt.getTime() !== siege.start.getTime())) {
    const fresh = { gateHp: full, citadelHp: full, siegeAt: siege.start, guardsLeft: row.ownerClanId ? guardsOn(row, now) : 0, guardHp: MONSTERS[guardOf(key)].hp };
    await db.castle.updateMany({ where: { key, siegeAt: row.siegeAt }, data: fresh });
    return { ...row, ...fresh };
  }
  return row;
}

/** GET /api/castle — every castle with its owner, the siege times and, where you stand, the walls. */
export async function getCastles() {
  const player = await getCurrentPlayer();
  const me = player && (await db.character.findUnique({ where: { playerId: player.id } }));
  if (!me) return jsonError("not logged in", 401);
  const now = new Date();
  const rows = await db.castle.findMany({ include: { owner: { select: { id: true, name: true, tag: true } } } });
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const hereKey = castleHere(me);
  const here = hereKey ? await castleNow(hereKey, now) : null;
  const siege = siegeNow(now);
  const next = nextSiege(now);
  const owner = (key: CastleKey) => byKey.get(key)?.owner ?? null;
  return Response.json({
    siege: siege ? { on: true, endsAt: siege.end } : { on: false, startsAt: next.start },
    myLuck: await clanLuck(me.clanId),
    castles: CASTLE_KEYS.map((key) => ({
      key,
      name: CASTLES[key].name,
      x: CASTLES[key].x,
      y: CASTLES[key].y,
      level: CASTLES[key].level,
      luck: castleLuck(key),
      owner: owner(key) ? { name: owner(key)!.name, tag: owner(key)!.tag, mine: owner(key)!.id === me.clanId } : null,
    })),
    here:
      hereKey && here
        ? {
            key: hereKey,
            maxHp: castleHp(hereKey),
            // Between sieges the walls stand whole.
            gateHp: siege ? here.gateHp : castleHp(hereKey),
            citadelHp: siege ? here.citadelHp : castleHp(hereKey),
            role: !me.clanId ? "none" : here.ownerClanId === me.clanId ? "defender" : "attacker",
            guards: here.ownerClanId ? guardsOn(here, now) : 0,
            guardsUntil: here.ownerClanId && guardsOn(here, now) > 0 ? here.guardsUntil : null,
            guardsLeft: siege ? here.guardsLeft : 0,
            guardHp: here.guardHp,
            guardMaxHp: MONSTERS[guardOf(hereKey)].hp,
            guardPrice: guardPrice(hereKey),
            canHire: !!me.clanId && here.ownerClanId === me.clanId && mayInvite(rankOf(me.clanRank)),
          }
        : null,
  });
}

/** POST /api/castle — { action: "storm", spell? } or { action: "repair" }. */
export async function castleAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  const key = castleHere(character);
  if (!key) return jsonError("There is no castle here.", 400);
  const now = new Date();
  if (body.action === "hire" || body.action === "extend") {
    try {
      return await hire(character, key, body.action, now);
    } catch (err) {
      if (err instanceof Refuse) return jsonError(err.message, 409);
      throw err;
    }
  }
  if (!siegeNow(now)) return jsonError(`The siege of ${CASTLES[key].name} has not begun. Sieges last one hour a day: see the times in the castle.`, 400);
  if (!character.clanId) return jsonError("Only clans fight over castles. Join or found a clan first.", 400);
  try {
    if (body.action === "storm") return await storm(character, key, body.spell, now);
    if (body.action === "repair") return await repair(character, key, now);
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof Refuse) return jsonError(err.message, 409);
    throw err;
  }
  return jsonError("Unknown action.", 400);
}

async function storm(c: Character, key: CastleKey, spellKey: unknown, now: Date) {
  const castle = await castleNow(key, now);
  const name = CASTLES[key].name;
  if (castle.ownerClanId === c.clanId) return jsonError(`${name} is yours. Defend it: mend the walls.`, 400);
  if (c.level < SIEGE.minLevel) return jsonError(`Heroes storm castles from level ${SIEGE.minLevel}.`, 400);

  // Hired guards stand at the gate: beat them first.
  const part = castle.guardsLeft > 0 && castle.ownerClanId ? ("guard" as const) : castle.gateHp > 0 ? ("gate" as const) : ("citadel" as const);
  const monster = part === "guard" ? guardOf(key) : part === "gate" ? ("castle_gate" as const) : ("castle_citadel" as const);
  const partHp = part === "guard" ? castle.guardHp : part === "gate" ? castle.gateHp : castle.citadelHp;

  const hp = hpSettle(c, now);
  let spend: Record<string, unknown> = {};
  let spell: SpellDef | null = null;
  if (spellKey !== undefined && spellKey !== null) {
    if (!isSpellKey(spellKey) || !knownSpells(c).includes(spellKey)) return jsonError("You do not know that spell.", 400);
    spell = SPELLS[spellKey];
    if (spell.kind === "laststand" || spell.kind === "mirror") return jsonError(`${spell.name} works against monsters and in duels, not here.`, 400);
    if (!duelSpell(spell)) return jsonError(`${spell.name} works against monsters only.`, 400);
    if (paysStamina(spell)) {
      const st = settleStamina(c, now);
      if (st.value < spell.cost) return jsonError(`You need ${spell.cost} stamina.`, 400);
      spend = { stamina: st.value - spell.cost, staminaUpdatedAt: st.updatedAt };
    } else {
      const mana = regenSettle(manaRegen(c), now, manaPeriod(c));
      if (mana.value < spell.cost) return jsonError(`You need ${spell.cost} mana.`, 400);
      spend = { mana: mana.value - spell.cost, manaUpdatedAt: mana.updatedAt };
    }
  }

  const shoots = shootsBow(c, spell);
  const arrows = shoots ? await arrowsLeft(c.id) : 0;
  const me = armed(c, hp.value, arrows);
  const round = spell
    ? castRound(me, spell, heroSpellPower(c), monster, partHp, serverRng)
    : attackRound(me, monster, partHp, serverRng, activePet(c.pet, c.petUntil, now));
  const dealt = partHp - round.monsterHp;
  const log = round.log.filter((l) => !l.endsWith("is defeated!"));
  let broke = false;
  let guardDown = false;
  let taken: { tag: string; name: string } | null = null;

  await db.$transaction(async (tx) => {
    if (shoots) log.push(...(await shootArrow(c, arrows, tx)));
    if (dealt > 0 && part === "guard") {
      const upd = await tx.castle.updateMany({
        where: { key, siegeAt: castle.siegeAt, guardsLeft: castle.guardsLeft, guardHp: castle.guardHp },
        data: dealt >= partHp ? { guardsLeft: { decrement: 1 }, guardHp: MONSTERS[monster].hp } : { guardHp: { decrement: dealt } },
      });
      if (upd.count !== 1) throw new Refuse("Someone else is fighting that guard — look again.");
      guardDown = dealt >= partHp;
    } else if (dealt > 0) {
      const field = part === "gate" ? "gateHp" : "citadelHp";
      const upd = await tx.castle.updateMany({
        where: { key, siegeAt: castle.siegeAt, ownerClanId: castle.ownerClanId, [field]: { gt: 0 } },
        data: { [field]: { decrement: dealt } },
      });
      if (upd.count !== 1) throw new Refuse("The walls have changed hands — look again.");
      const left = await tx.castle.findUniqueOrThrow({ where: { key } });
      if (part === "gate" && left.gateHp <= 0) {
        broke = true;
        await tx.castle.update({ where: { key }, data: { gateHp: 0 } });
      }
      if (part === "citadel" && left.citadelHp <= 0) {
        const clan = await tx.clan.findUniqueOrThrow({ where: { id: c.clanId! } });
        taken = { tag: clan.tag, name: clan.name };
        const full = castleHp(key);
        await tx.castle.update({
          where: { key },
          data: { ownerClanId: clan.id, gateHp: full, citadelHp: full, takenAt: now, guards: 0, guardsUntil: null, guardsLeft: 0 },
        });
        await announceCapture(tx, key, clan, castle.ownerClanId, c.name);
      }
    }
    const lost = round.outcome === "lost" && !taken && !guardDown;
    const data = lost ? { ...spend, ...(deathData(c, now, log) as object) } : { ...spend, hp: round.playerHp, hpUpdatedAt: hp.updatedAt };
    await saveCharacter(tx, c, data);
  });

  if (taken) {
    const t = taken as { tag: string; name: string };
    log.push(`🏰 The citadel falls! [${t.tag}] ${t.name} now holds ${name}. Every member gets +${castleLuck(key)} luck.`);
  } else if (guardDown) {
    const left = castle.guardsLeft - 1;
    log.push(left > 0 ? `A castle guard falls! ${left} more stand at the gate.` : "The last castle guard falls! Now storm the gate.");
  } else if (part === "guard") log.push(`The castle guard has ${Math.max(0, partHp - dealt)} health left.`);
  else if (broke) log.push(`The gate of ${name} breaks! Now storm the citadel.`);
  else if (dealt > 0) log.push(`The ${part === "gate" ? "gate" : "citadel"} of ${name} has ${Math.max(0, partHp - dealt)} health left.`);
  return Response.json({ character: await loadView(c.id), log });
}

/** The leader or an officer hires one more guard, or pays the guards for another week, from the clan treasury. */
async function hire(c: Character, key: CastleKey, action: "hire" | "extend", now: Date) {
  const name = CASTLES[key].name;
  const castle = await castleNow(key, now);
  if (!c.clanId || castle.ownerClanId !== c.clanId) return jsonError(`Only the clan that holds ${name} hires its guards.`, 400);
  if (!mayInvite(rankOf(c.clanRank))) return jsonError("Only the clan leader and officers hire guards.", 400);
  if (siegeNow(now)) return jsonError("Not during a siege. Hire guards before it begins.", 400);
  const serving = guardsOn(castle, now);
  const price = guardPrice(key);
  let cost: number;
  let data: { guards: number; guardsUntil: Date };
  let line: string;
  if (action === "hire") {
    if (serving >= GUARDS.max) return jsonError(`At most ${GUARDS.max} guards.`, 400);
    cost = price;
    // A new guard serves as long as the others; if none serve, for a week.
    data = { guards: serving + 1, guardsUntil: serving > 0 ? castle.guardsUntil! : new Date(now.getTime() + GUARDS.days * 86_400_000) };
    line = `A guard joins the garrison of ${name}: ${serving + 1} of ${GUARDS.max}. −${cost} gold from the treasury.`;
  } else {
    if (serving === 0) return jsonError("No guards serve now. Hire one first.", 400);
    cost = price * serving;
    data = { guards: serving, guardsUntil: new Date(castle.guardsUntil!.getTime() + GUARDS.days * 86_400_000) };
    line = `The ${serving} guards of ${name} are paid for another ${GUARDS.days} days. −${cost} gold from the treasury.`;
  }
  await db.$transaction(async (tx) => {
    const paid = await tx.clan.updateMany({ where: { id: c.clanId!, treasury: { gte: cost } }, data: { treasury: { decrement: cost } } });
    if (paid.count !== 1) throw new Refuse(`The clan treasury needs ${cost} gold.`);
    const upd = await tx.castle.updateMany({ where: { key, ownerClanId: c.clanId, guards: castle.guards, guardsUntil: castle.guardsUntil }, data });
    if (upd.count !== 1) throw new Refuse("The garrison changed — look again.");
  });
  countGold(["spent", "castle_guards", cost]);
  return Response.json({ character: await loadView(c.id), log: [line] });
}

async function repair(c: Character, key: CastleKey, now: Date) {
  const castle = await castleNow(key, now);
  const name = CASTLES[key].name;
  if (castle.ownerClanId !== c.clanId) return jsonError(`Only the clan that holds ${name} mends its walls.`, 400);
  const full = castleHp(key);
  // The breached gate first: shut the way in. Otherwise the citadel.
  const part = castle.gateHp < full && (castle.gateHp === 0 || castle.citadelHp >= full) ? ("gate" as const) : ("citadel" as const);
  const partHp = part === "gate" ? castle.gateHp : castle.citadelHp;
  if (partHp >= full) return jsonError(`The walls of ${name} are whole.`, 400);
  if (c.gold < SIEGE.repairGold) return jsonError(`A repair costs ${SIEGE.repairGold} gold. You have ${c.gold}.`, 400);
  const amount = Math.min(SIEGE.repairHp, full - partHp);
  try {
    await db.$transaction(async (tx) => {
      const field = part === "gate" ? "gateHp" : "citadelHp";
      const upd = await tx.castle.updateMany({
        where: { key, siegeAt: castle.siegeAt, ownerClanId: c.clanId, [field]: partHp },
        data: { [field]: { increment: amount } },
      });
      if (upd.count !== 1) throw new Refuse("The walls changed while you worked — look again.");
      await saveCharacter(tx, c, { gold: { decrement: SIEGE.repairGold } });
    });
  } catch (err) {
    if (err instanceof Refuse) return jsonError(err.message, 409);
    throw err;
  }
  countGold(["spent", "castle_repair", SIEGE.repairGold]);
  const what = part === "gate" ? "gate" : "citadel";
  return Response.json({
    character: await loadView(c.id),
    log: [`You mend the ${what} of ${name}: +${amount} (${partHp + amount}/${full}). −${SIEGE.repairGold} gold.`],
  });
}

/** The Town Crier tells everyone; both clans hear it in their chats. */
async function announceCapture(tx: Tx, key: CastleKey, clan: { id: string; tag: string; name: string }, oldOwnerId: string | null, hero: string) {
  const name = CASTLES[key].name;
  const old = oldOwnerId ? await tx.clan.findUnique({ where: { id: oldOwnerId } }) : null;
  const text = old
    ? `Hear ye! [${clan.tag}] ${clan.name} has stormed ${name} and taken it from [${old.tag}] ${old.name}. ${hero} broke the citadel.`
    : `Hear ye! [${clan.tag}] ${clan.name} has taken ${name}. ${hero} broke the citadel.`;
  const crier = await tx.character.findUnique({ where: { id: CRIER.characterId }, select: { id: true } });
  if (crier) {
    await tx.forumTopic.upsert({
      where: { id: CRIER.castleTopic },
      create: { id: CRIER.castleTopic, section: "news", title: "Castle sieges", authorId: crier.id },
      update: { lastPostAt: new Date() },
    });
    await tx.forumPost.create({ data: { topicId: CRIER.castleTopic, authorId: crier.id, text } });
    await tx.chatMessage.create({ data: { authorId: crier.id, room: clanRoom(clan.id), text: `🏰 ${name} is ours! +${castleLuck(key)} luck for every member.` } });
    if (old) await tx.chatMessage.create({ data: { authorId: crier.id, room: clanRoom(old.id), text: `🏰 ${name} has fallen to [${clan.tag}] ${clan.name}.` } });
  }
}
