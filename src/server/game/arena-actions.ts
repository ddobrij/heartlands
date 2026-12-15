
import { heroSpellPower, wearsBow } from "./smithing";
import "server-only";
import { ARENA, BOSS, DUEL, RING, RING_WAYS, atGate, bossStep, elo, inRing, isRingWay, winnings } from "@/content/arena";
import { classTitle, heroWard } from "@/content/classes";
import { ITEMS } from "@/content/items";
import { SPELLS, SPELL_RULES, duelSpell, isSpellKey, knownSpells, type SpellDef, paysStamina } from "@/content/spells";
import { STAMINA_REGEN_SECONDS } from "@/content/world";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { addExperience } from "./character";
import { hpPeriod, hpRegen, manaPeriod, manaRegen } from "./character-view";
import { attackRound, castRound } from "./combat";
import { activePet } from "./taming";
import { duel, type Duelist } from "./duel";
import { armed, arrowsLeft, deathData, spendArrow } from "./fight-actions";
import { giveItems, saveCharacter } from "./inventory";
import { loadAction } from "./load";
import { regenSettle } from "./regen";
import { serverRng } from "./rng";
import { Conflict, loadView } from "./view";
import { joinTournament, leaveTournament, tournamentInfo } from "./tournament";

type Loaded = Exclude<Awaited<ReturnType<typeof loadAction>>, { error: Response }>;
type Character = Loaded["character"];

const atArena = (c: { inCity: boolean; insideMine: string | null; x: number; y: number }) => !c.inCity && !c.insideMine && c.x === ARENA.x && c.y === ARENA.y;

/** Your cell on the field, or null when you are not on it. */
const ringOf = (c: { inCity: boolean; insideMine: string | null; x: number; y: number; ringX: number | null; ringY: number | null }) =>
  atArena(c) && c.ringX != null && c.ringY != null ? { x: c.ringX, y: c.ringY } : null;

const wayWord = (w: string | null) => (w && isRingWay(w) ? RING_WAYS[w].word : null);

/** A hero as a duellist: worn gear (a bow only with arrows) and the pet at their side. */
export function duelist(c: Character, arrows = 0, now = new Date()): Duelist {
  const f = armed(c, c.maxHp, arrows);
  return {
    ...f,
    pet: activePet(c.pet, c.petUntil, now),
    ward: heroWard(c),
    drainShare: c.mastery === "soulbinder" ? SPELL_RULES.soulbinderPvpDrain : undefined,
    name: c.name,
    maxHp: c.maxHp,
    maxMana: c.maxMana,
    maxStamina: c.maxStamina,
    power: heroSpellPower(c),
    spells: knownSpells(c).filter((k) => duelSpell(SPELLS[k])),
  };
}

/** Seconds until this hero may strike the Champion again. */
const strikeWait = (c: { lastBossAt: Date | null }, now: Date) =>
  c.lastBossAt ? Math.max(0, Math.ceil(RING.strikeSeconds - (now.getTime() - c.lastBossAt.getTime()) / 1000)) : 0;

/** The boss row, brought back to life if its time has come. */
async function bossNow(now: Date) {
  // The first time it shows up anywhere on the field; later where it fell.
  const row = await db.boss.upsert({
    where: { key: BOSS.key },
    create: { key: BOSS.key, hp: BOSS.maxHp, x: serverRng.int(1, RING.size), y: serverRng.int(1, RING.size) },
    update: {},
  });
  if (row.respawnAt && row.respawnAt <= now) {
    await db.boss.updateMany({ where: { key: BOSS.key, respawnAt: { lte: now } }, data: { hp: BOSS.maxHp, respawnAt: null, fromX: null, fromY: null, wentDir: null, moveAt: null } });
    return { ...row, hp: BOSS.maxHp, respawnAt: null, fromX: null, fromY: null, wentDir: null, moveAt: null };
  }
  // Its pause after a blow is over: it walks off one cell and leaves tracks.
  if (!row.respawnAt && row.moveAt && row.moveAt <= now) {
    const to = bossStep(row.x, row.y, (n) => serverRng.int(0, n - 1));
    const data = { x: to.x, y: to.y, fromX: row.x, fromY: row.y, wentDir: to.way, moveAt: null };
    const moved = await db.boss.updateMany({ where: { key: BOSS.key, moveAt: row.moveAt, respawnAt: null }, data });
    return moved.count === 1 ? { ...row, ...data } : await db.boss.findUniqueOrThrow({ where: { key: BOSS.key } });
  }
  return row;
}

/** GET /api/arena — challenges, the top heroes, the boss and your rewards. */
export async function getArena() {
  const player = await getCurrentPlayer();
  const me = player && (await db.character.findUnique({ where: { playerId: player.id } }));
  if (!me) return jsonError("not logged in", 401);
  const now = new Date();
  const [challenges, top, boss, hits, rewards] = await Promise.all([
    db.duelChallenge.findMany({ orderBy: { createdAt: "asc" }, take: 50, include: { character: { include: { clan: { select: { tag: true } } } } } }),
    db.character.findMany({ where: { OR: [{ arenaWins: { gt: 0 } }, { arenaLosses: { gt: 0 } }] }, orderBy: { arenaRating: "desc" }, take: 10, include: { clan: { select: { tag: true } } } }),
    bossNow(now),
    db.bossHit.findMany({ where: { bossKey: BOSS.key }, orderBy: { damage: "desc" }, take: 5, include: { character: { select: { name: true } } } }),
    db.bossReward.findMany({ where: { characterId: me.id } }),
  ]);
  const ring = ringOf(me);
  const myHit = await db.bossHit.findUnique({ where: { bossKey_characterId: { bossKey: BOSS.key, characterId: me.id } } });
  return Response.json({
    me: { rating: me.arenaRating, wins: me.arenaWins, losses: me.arenaLosses, cooldown: me.lastDuelAt ? Math.max(0, Math.ceil(DUEL.cooldownSeconds - (now.getTime() - me.lastDuelAt.getTime()) / 1000)) : 0 },
    challenges: challenges.map((d) => ({
      id: d.id,
      mine: d.characterId === me.id,
      name: d.character.name,
      tag: d.character.clan?.tag ?? null,
      level: d.character.level,
      title: classTitle(d.character.heroClass, d.character.mastery),
      rating: d.character.arenaRating,
      stake: d.stake,
    })),
    top: top.map((c) => ({ name: c.name, tag: c.clan?.tag ?? null, level: c.level, title: classTitle(c.heroClass, c.mastery), rating: c.arenaRating, wins: c.arenaWins, losses: c.arenaLosses })),
    boss: {
      hp: boss.respawnAt ? 0 : boss.hp,
      maxHp: BOSS.maxHp,
      respawnAt: boss.respawnAt,
      myDamage: myHit?.damage ?? 0,
      best: hits.map((h) => ({ name: h.character.name, damage: h.damage })),
      // Only those on its cell see it; only those where it stood see its tracks.
      here: !boss.respawnAt && ring !== null && ring.x === boss.x && ring.y === boss.y,
      /** Seconds until it walks off (0: it is not about to). */
      moveIn: boss.moveAt ? Math.max(0, Math.ceil((boss.moveAt.getTime() - now.getTime()) / 1000)) : 0,
      /** Seconds until you may strike it again. */
      wait: strikeWait(me, now),
      atGate: ring !== null && atGate(ring.x, ring.y),
      tracks: ring && !(ring.x === boss.x && ring.y === boss.y) && ring.x === boss.fromX && ring.y === boss.fromY ? wayWord(boss.wentDir) : null,
    },
    tournament: await tournamentInfo(me, now),
    rewards: { count: rewards.length, xp: rewards.reduce((s, r) => s + r.xp, 0), gold: rewards.reduce((s, r) => s + r.gold, 0), items: rewards.map((r) => r.item).filter(Boolean) },
  });
}

/** POST /api/arena — challenge / cancel / accept / boss / claim. */
export async function arena(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atArena(character)) return jsonError(`Go to the ${ARENA.name} first.`, 400);
  const now = new Date();
  try {
    if (body.action === "challenge") return await challenge(character, body.stake);
    if (body.action === "cancel") return await cancel(character);
    if (body.action === "accept") return await accept(character, body.id, now);
    if (body.action === "enter_ring") return await enterRing(character);
    if (body.action === "leave_ring") return await leaveRing(character);
    if (body.action === "ring_step") return await ringStep(character, body.direction, now);
    if (body.action === "boss") return await fightBoss(character, body.spell, now);
    if (body.action === "claim") return await claim(character);
    if (body.action === "join") return await joinTournament(character, now);
    if (body.action === "leave") return await leaveTournament(character, now);
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof Gone) return jsonError(err.message, 409);
    throw err;
  }
  return jsonError("Unknown action.", 400);
}

class Gone extends Error {}

async function challenge(c: Character, rawStake: unknown) {
  if (c.level < DUEL.minLevel) return jsonError(`Duels start at level ${DUEL.minLevel}.`, 400);
  const stake = Number(rawStake ?? 0);
  if (!Number.isInteger(stake) || stake < 0 || stake > DUEL.maxStake) return jsonError(`The stake is 0 to ${DUEL.maxStake} gold.`, 400);
  if (stake > c.gold) return jsonError("You do not have that much gold.", 400);
  const open = await db.duelChallenge.findUnique({ where: { characterId: c.id } });
  if (open) return jsonError("You already have an open challenge.", 400);
  await db.$transaction(async (tx) => {
    await saveCharacter(tx, c, { gold: { decrement: stake } });
    await tx.duelChallenge.create({ data: { characterId: c.id, stake } });
  });
  return Response.json({ character: await loadView(c.id), log: [`You raise your banner: anyone may duel you${stake ? ` for ${stake} gold` : ""}.`] });
}

async function cancel(c: Character) {
  const open = await db.duelChallenge.findUnique({ where: { characterId: c.id } });
  if (!open) return jsonError("You have no open challenge.", 400);
  await db.$transaction(async (tx) => {
    const del = await tx.duelChallenge.deleteMany({ where: { id: open.id } });
    if (del.count !== 1) throw new Gone("Someone has just accepted it!");
    await saveCharacter(tx, c, { gold: { increment: open.stake } });
  });
  return Response.json({ character: await loadView(c.id), log: [`You lower your banner.${open.stake ? ` ${open.stake} gold comes back.` : ""}`] });
}

async function accept(c: Character, id: unknown, now: Date) {
  if (typeof id !== "string") return jsonError("Which challenge?", 400);
  if (c.level < DUEL.minLevel) return jsonError(`Duels start at level ${DUEL.minLevel}.`, 400);
  if (c.lastDuelAt && now.getTime() - c.lastDuelAt.getTime() < DUEL.cooldownSeconds * 1000) return jsonError("Catch your breath first (10 seconds between duels).", 400);
  const ch = await db.duelChallenge.findUnique({ where: { id } });
  if (!ch) return jsonError("That challenge is gone.", 400);
  if (ch.characterId === c.id) return jsonError("You cannot duel yourself.", 400);
  if (c.gold < ch.stake) return jsonError(`You need ${ch.stake} gold for the stake.`, 400);
  const foe = await db.character.findUnique({ where: { id: ch.characterId }, include: { fight: true, gear: true } });
  if (!foe) return jsonError("That challenge is gone.", 400);

  const [myArrows, foeArrows] = await Promise.all([arrowsLeft(c.id), arrowsLeft(foe.id)]);
  const result = duel(duelist(c, myArrows, now), duelist(foe, foeArrows, now), serverRng);
  // A bow shoots one arrow per duel.
  for (const [h, n] of [[c, myArrows], [foe, foeArrows]] as const) if (n > 0 && wearsBow(h.gear)) await spendArrow(h.id);
  const iWon = result.winner === 0;
  const r = iWon ? elo(c.arenaRating, foe.arenaRating) : elo(foe.arenaRating, c.arenaRating);
  const pot = winnings(ch.stake);
  const myRating = iWon ? r.winner : r.loser;
  const foeRating = iWon ? r.loser : r.winner;
  await db.$transaction(async (tx) => {
    const del = await tx.duelChallenge.deleteMany({ where: { id: ch.id } });
    if (del.count !== 1) throw new Gone("Someone else accepted it first.");
    await saveCharacter(tx, c, {
      gold: { increment: (iWon ? pot : 0) - ch.stake },
      arenaRating: myRating,
      ...(iWon ? { arenaWins: { increment: 1 } } : { arenaLosses: { increment: 1 } }),
      lastDuelAt: now,
    });
    await tx.character.update({
      where: { id: foe.id },
      data: {
        gold: { increment: iWon ? 0 : pot },
        arenaRating: foeRating,
        ...(iWon ? { arenaLosses: { increment: 1 } } : { arenaWins: { increment: 1 } }),
        version: { increment: 1 },
      },
    });
    const text = iWon
      ? `${c.name} accepted your challenge at the ${ARENA.name} and won in ${result.rounds} rounds. Rating ${foe.arenaRating} → ${foeRating}.${ch.stake ? ` You lost your stake of ${ch.stake} gold.` : ""}`
      : `${c.name} accepted your challenge at the ${ARENA.name} and lost in ${result.rounds} rounds. Rating ${foe.arenaRating} → ${foeRating}.${ch.stake ? ` You win ${pot} gold.` : ""}`;
    await tx.message.create({ data: { fromId: c.id, toId: foe.id, text } });
  });
  const log = [
    `⚔ Duel: ${c.name} vs ${foe.name}`,
    ...result.log,
    `${iWon ? "Victory!" : "Defeat."} Rating ${c.arenaRating} → ${myRating}.${ch.stake ? (iWon ? ` +${pot - ch.stake} gold.` : ` −${ch.stake} gold.`) : ""} (Arena duels do not hurt your real health.)`,
  ];
  return Response.json({ character: await loadView(c.id), log });
}

async function fightBoss(c: Character, spellKey: unknown, now: Date) {
  const boss = await bossNow(now);
  if (boss.respawnAt) return jsonError("The Horned Champion is not here yet.", 400);
  const ring = ringOf(c);
  if (!ring) return jsonError("Walk onto the field of the Proving Grounds first.", 400);
  if (ring.x !== boss.x || ring.y !== boss.y) {
    const went = ring.x === boss.fromX && ring.y === boss.fromY ? wayWord(boss.wentDir) : null;
    return jsonError(went ? `You could not strike: the Horned Champion has gone ${went}.` : "The Horned Champion is not here. Look for its tracks.", 400);
  }
  const wait = strikeWait(c, now);
  if (wait > 0) return jsonError(`Catch your breath: ${wait} s before the next blow.`, 400);
  const hp = regenSettle(hpRegen(c), now, hpPeriod(c));
  let spend: Record<string, unknown> = {};
  let spell: SpellDef | null = null;
  if (spellKey !== undefined && spellKey !== null) {
    if (!isSpellKey(spellKey) || !knownSpells(c).includes(spellKey)) return jsonError("You do not know that spell.", 400);
    spell = SPELLS[spellKey];
    if (spell.kind === "laststand" || spell.kind === "mirror") return jsonError(`${spell.name} works against monsters and in duels, not here.`, 400);
    if (spell.kind === "dream") return jsonError(`${spell.name} works only on another hero.`, 400);
    if (!duelSpell(spell)) return jsonError(`${spell.name} works against monsters only.`, 400);
    if (paysStamina(spell)) {
      const st = regenSettle({ value: c.stamina, max: c.maxStamina, updatedAt: c.staminaUpdatedAt }, now, STAMINA_REGEN_SECONDS);
      if (st.value < spell.cost) return jsonError(`You need ${spell.cost} stamina.`, 400);
      spend = { stamina: st.value - spell.cost, staminaUpdatedAt: st.updatedAt };
    } else {
      const mana = regenSettle(manaRegen(c), now, manaPeriod(c));
      if (mana.value < spell.cost) return jsonError(`You need ${spell.cost} mana.`, 400);
      spend = { mana: mana.value - spell.cost, manaUpdatedAt: mana.updatedAt };
    }
  }
  const me = armed(c, hp.value);
  const round = spell
    ? castRound(me, spell, heroSpellPower(c), BOSS.key, boss.hp, serverRng)
    : attackRound(me, BOSS.key, boss.hp, serverRng, activePet(c.pet, c.petUntil, now));
  const dealt = boss.hp - round.monsterHp;
  const log = round.log.filter((l) => !l.endsWith("is defeated!"));
  let killed = false;
  let paused = false;

  await db.$transaction(async (tx) => {
    if (dealt > 0) {
      const upd = await tx.boss.updateMany({ where: { key: BOSS.key, respawnAt: null, hp: { gt: 0 } }, data: { hp: { decrement: dealt } } });
      if (upd.count !== 1) throw new Gone("Someone else has just slain the Champion!");
      await tx.bossHit.upsert({
        where: { bossKey_characterId: { bossKey: BOSS.key, characterId: c.id } },
        create: { bossKey: BOSS.key, characterId: c.id, damage: dealt },
        update: { damage: { increment: dealt } },
      });
      const left = await tx.boss.findUniqueOrThrow({ where: { key: BOSS.key } });
      if (left.hp <= 0) {
        killed = true;
        const [lo, hi] = BOSS.respawnHours;
        const hours = lo + serverRng.int(0, (hi - lo) * 60) / 60;
        await tx.boss.update({ where: { key: BOSS.key }, data: { hp: 0, respawnAt: new Date(now.getTime() + hours * 3600_000) } });
        const hits = await tx.bossHit.findMany({ where: { bossKey: BOSS.key } });
        const total = hits.reduce((s, h) => s + h.damage, 0) || 1;
        // Everyone who did at least 5% of the damage also gets a Champion's Hide (the killer two).
        await tx.bossReward.createMany({
          data: hits
            .filter((h) => h.damage * 20 >= total || h.characterId === c.id)
            .flatMap((h) => Array.from({ length: h.characterId === c.id ? 2 : 1 }, () => ({ characterId: h.characterId, xp: 0, gold: 0, item: "champion_hide" }))),
        });
        await tx.bossReward.createMany({
          data: hits.map((h) => ({
            characterId: h.characterId,
            xp: Math.max(1, Math.round((BOSS.rewardXp * h.damage) / total)),
            gold: Math.max(1, Math.round((BOSS.rewardGold * h.damage) / total)),
            item: h.characterId === c.id ? BOSS.killerItem : null,
          })),
        });
        await tx.bossHit.deleteMany({ where: { bossKey: BOSS.key } });
      }
    }
    // Having struck back, it stays a little, then walks off (it falls where it stands).
    if (!killed) {
      const set = await tx.boss.updateMany({ where: { key: BOSS.key, moveAt: null, respawnAt: null }, data: { moveAt: new Date(now.getTime() + RING.moveSeconds * 1000) } });
      paused = set.count === 1;
    }
    const lost = round.outcome === "lost" && !killed;
    const data = lost
      ? { ...spend, lastBossAt: now, ...(deathData(c, now, log) as object) }
      : { ...spend, lastBossAt: now, hp: round.playerHp, hpUpdatedAt: hp.updatedAt };
    await saveCharacter(tx, c, data);
  });
  if (killed) log.push(`🏆 The Horned Champion falls! Your blow ends it — the Champion's Horn is yours. Everyone who fought gets a share: collect it here.`);
  else if (dealt > 0) log.push(`The Champion has ${Math.max(0, boss.hp - dealt)} health left.`);
  if (!killed && round.outcome !== "lost") {
    const leaves = paused ? RING.moveSeconds : Math.max(0, Math.ceil(((boss.moveAt?.getTime() ?? now.getTime()) - now.getTime()) / 1000));
    log.push(leaves > 0 ? `The Horned Champion shakes its horns: in ${leaves} s it will walk off.` : "The Horned Champion is about to walk off.");
  }
  return Response.json({ character: await loadView(c.id), log });
}

async function enterRing(c: Character) {
  if (ringOf(c)) return jsonError("You are already on the field.", 400);
  await db.$transaction((tx) => saveCharacter(tx, c, { ringX: RING.gate.x, ringY: RING.gate.y }));
  return Response.json({ character: await loadView(c.id), log: ["You walk through the gate onto the field of the Proving Grounds."] });
}

async function leaveRing(c: Character) {
  const ring = ringOf(c);
  if (!ring) return jsonError("You are not on the field.", 400);
  if (!atGate(ring.x, ring.y)) return jsonError(`The way out is the gate at [${RING.gate.x}, ${RING.gate.y}].`, 400);
  await db.$transaction((tx) => saveCharacter(tx, c, { ringX: null, ringY: null }));
  return Response.json({ character: await loadView(c.id), log: ["You leave the field."] });
}

async function ringStep(c: Character, direction: unknown, now: Date) {
  const ring = ringOf(c);
  if (!ring) return jsonError("You are not on the field.", 400);
  if (!isRingWay(direction)) return jsonError("Unknown direction.", 400);
  const x = ring.x + RING_WAYS[direction].dx;
  const y = ring.y + RING_WAYS[direction].dy;
  if (!inRing(x, y)) return jsonError("The fence of the field stops you.", 400);
  await db.$transaction((tx) => saveCharacter(tx, c, { ringX: x, ringY: y }));
  const boss = await bossNow(now);
  const log: string[] = [];
  if (!boss.respawnAt && boss.x === x && boss.y === y) log.push("The Horned Champion is here!");
  else if (!boss.respawnAt && boss.fromX === x && boss.fromY === y && wayWord(boss.wentDir)) log.push(`Fresh tracks: the Horned Champion went ${wayWord(boss.wentDir)}.`);
  return Response.json({ character: await loadView(c.id), log });
}

async function claim(c: Character) {
  const rewards = await db.bossReward.findMany({ where: { characterId: c.id } });
  if (rewards.length === 0) return jsonError("Nothing to collect.", 400);
  const xp = rewards.reduce((s, r) => s + r.xp, 0);
  const gold = rewards.reduce((s, r) => s + r.gold, 0);
  const items: Record<string, number> = {};
  for (const r of rewards) if (r.item) items[r.item] = (items[r.item] ?? 0) + 1;
  const p = addExperience(c, xp);
  const log = [`Your share of the Champion's reward: +${xp} experience, +${gold} gold${Object.keys(items).length ? `, ${Object.keys(items).map((k) => ITEMS[k as keyof typeof ITEMS].name).join(", ")}` : ""}.`];
  if (p.levelsGained > 0) log.push(`Level up! You are now level ${p.level}. +${p.levelsGained * 5} stat points.`);
  await db.$transaction(async (tx) => {
    const del = await tx.bossReward.deleteMany({ where: { id: { in: rewards.map((r) => r.id) } } });
    if (del.count !== rewards.length) throw new Gone("Already collected.");
    await saveCharacter(tx, c, { xp: p.xp, level: p.level, statPoints: p.statPoints, gold: { increment: gold } });
    await giveItems(tx, c.id, items, true);
  });
  return Response.json({ character: await loadView(c.id), log });
}
