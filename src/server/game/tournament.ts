import "server-only";
import { ARENA, CRIER, DUEL, TOURNAMENT, nextTournament, prizes, tierOf } from "@/content/arena";
import { ITEMS } from "@/content/items";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { duel } from "./duel";
import { duelist } from "./arena-actions";
import { serverRng } from "./rng";
import { runBracket } from "./tournament-rules";
import { Conflict, loadView } from "./view";
import { giveItems, saveCharacter } from "./inventory";
import { jsonError } from "@/server/auth/request";

type Log = { tier: string; lines: string[] }[];

let lastCheck = 0;

/** Runs every tournament whose time has come. Cheap to call often: checks at most every 20 s per server. */
export async function runDueTournaments(now = new Date(), force = false) {
  if (!force && now.getTime() - lastCheck < 20_000) return;
  lastCheck = now.getTime();
  const due = await db.tournament.findMany({ where: { status: "open", startsAt: { lte: now } } });
  for (const t of due) {
    // Only one request may run it.
    const claimed = await db.tournament.updateMany({ where: { id: t.id, status: "open" }, data: { status: "running" } });
    if (claimed.count !== 1) continue;
    await runTournament(t.id);
  }
}

async function runTournament(id: string) {
  const entries = await db.tournamentEntry.findMany({ where: { tournamentId: id }, include: { character: { include: { gear: true, fight: true } } } });
  // Bows shoot one arrow per blow, all through the bracket.
  const quivers = await db.inventoryItem.findMany({ where: { item: "arrow", characterId: { in: entries.map((e) => e.characterId) } }, select: { characterId: true, quantity: true } });
  const arrows = new Map(quivers.map((q) => [q.characterId, q.quantity]));
  const shot = new Map<string, number>();
  const shoot = (cid: string, n: number) => {
    if (n === 0) return;
    arrows.set(cid, (arrows.get(cid) ?? 0) - n);
    shot.set(cid, (shot.get(cid) ?? 0) + n);
  };
  const log: Log = [];
  const gold = new Map<string, number>();
  const notes = new Map<string, string>();
  const places = new Map<string, number>();
  const winners: string[] = [];
  let fees = 0;
  let paid = 0;

  TOURNAMENT.tiers.forEach((tier, i) => {
    const group = entries.filter((e) => e.tier === i);
    if (group.length === 0) return;
    if (group.length === 1) {
      const e = group[0];
      gold.set(e.characterId, e.fee);
      notes.set(e.characterId, `Tournament (${tier.name}): nobody else came, so it did not take place. Your fee of ${e.fee} gold is back.`);
      return;
    }
    const pot = tier.prize + group.reduce((s, e) => s + e.fee, 0);
    const byId = new Map(group.map((e) => [e.characterId, e]));
    const result = runBracket(
      group.map((e) => e.characterId),
      (a, b) => {
        const r = duel(duelist(byId.get(a)!.character, arrows.get(a) ?? 0), duelist(byId.get(b)!.character, arrows.get(b) ?? 0), serverRng);
        shoot(a, r.shots[0]);
        shoot(b, r.shots[1]);
        return r;
      },
      serverRng,
    );
    const name = (cid: string) => byId.get(cid)!.character.name;
    const lines = [`${tier.name} (levels ${tier.from}–${tier.to === 999 ? "+" : tier.to}): ${group.length} heroes, pot ${pot} gold.`];
    for (const b of result.bouts) {
      lines.push(
        b.b === null
          ? `Round ${b.round}: ${name(b.a)} waits for the next round.`
          : `Round ${b.round}: ${name(b.winner)} beats ${name(b.winner === b.a ? b.b : b.a)} in ${b.rounds} rounds.`,
      );
    }
    fees += pot - tier.prize;
    const money = prizes(pot, [...result.places.values()]);
    for (const [cid, place] of result.places) {
      places.set(cid, place);
      gold.set(cid, money.get(place) ?? 0);
      paid += money.get(place) ?? 0;
      if (place === 1) winners.push(cid);
    }
    const podium = [...result.places.entries()].sort((x, y) => x[1] - y[1]);
    lines.push(`Winners: ${podium.map(([cid, p]) => `${p}. ${name(cid)} (${money.get(p) ?? 0} gold)`).join(", ")}.`);
    log.push({ tier: tier.name, lines });
    for (const e of group) {
      const p = places.get(e.characterId);
      notes.set(
        e.characterId,
        p
          ? `Tournament (${tier.name}): you took place ${p} and win ${money.get(p) ?? 0} gold${p === 1 ? ` and the ${ITEMS[TOURNAMENT.trophy].name}` : ""}! See the Proving Grounds for the whole bracket.`
          : `Tournament (${tier.name}): you were knocked out this time. See the Proving Grounds for the whole bracket.`,
      );
    }
  });

  await db.$transaction(async (tx) => {
    for (const e of entries) {
      const g = gold.get(e.characterId) ?? 0;
      if (g > 0) await tx.character.update({ where: { id: e.characterId }, data: { gold: { increment: g }, version: { increment: 1 } } });
      if (places.has(e.characterId)) await tx.tournamentEntry.update({ where: { tournamentId_characterId: { tournamentId: id, characterId: e.characterId } }, data: { place: places.get(e.characterId) } });
      const note = notes.get(e.characterId);
      if (note) await tx.message.create({ data: { fromId: e.characterId, toId: e.characterId, text: note } });
    }
    for (const [cid, n] of shot) {
      // Never below zero, if some arrows were given away meanwhile.
      const took = await tx.inventoryItem.updateMany({ where: { characterId: cid, item: "arrow", quantity: { gte: n } }, data: { quantity: { decrement: n } } });
      if (took.count === 0) await tx.inventoryItem.updateMany({ where: { characterId: cid, item: "arrow" }, data: { quantity: 0 } });
    }
    for (const cid of winners) await giveItems(tx, cid, { [TOURNAMENT.trophy]: 1 }, true);
    await tx.tournament.update({ where: { id }, data: { status: "done", log } });
  });
  // The entrants' own fees go round; the rest of the prizes comes from the game.
  countGold(["passed", "tournament", Math.min(fees, paid)], ["earned", "tournament", paid - fees]);
  await crierPost(log);
}

/** The Town Crier reads the results out in the news. */
async function crierPost(log: Log) {
  // Nobody fought: no news (owner's word).
  if (log.length === 0) return;
  const crier = await db.character.findUnique({ where: { id: CRIER.characterId }, select: { id: true } });
  if (!crier) return;
  const text = ["Hear ye, heroes! The tournament at the Proving Grounds is over.", ...log.flatMap((g) => ["", ...g.lines])].join("\n");
  const now = new Date();
  await db.forumTopic.upsert({
    where: { id: CRIER.tournamentTopic },
    create: { id: CRIER.tournamentTopic, section: "news", title: "Tournaments at the Proving Grounds", authorId: crier.id },
    update: { lastPostAt: now },
  });
  await db.forumPost.create({ data: { topicId: CRIER.tournamentTopic, authorId: crier.id, text } });
}

/** What the arena panel shows about tournaments. */
export async function tournamentInfo(me: { id: string; level: number }, now = new Date()) {
  await runDueTournaments(now);
  const startsAt = nextTournament(now);
  const [next, last] = await Promise.all([
    db.tournament.findUnique({ where: { startsAt }, include: { entries: { include: { character: { select: { name: true, level: true } } } } } }),
    db.tournament.findFirst({ where: { status: "done" }, orderBy: { startsAt: "desc" } }),
  ]);
  const tier = tierOf(me.level);
  return {
    startsAt: startsAt.toISOString(),
    tier: tier >= 0 ? { ...TOURNAMENT.tiers[tier], index: tier } : null,
    joined: next?.entries.some((e) => e.characterId === me.id) ?? false,
    entrants: (next?.entries ?? [])
      .filter((e) => e.tier === tier)
      .map((e) => ({ name: e.character.name, level: e.character.level })),
    last: last ? { startsAt: last.startsAt.toISOString(), log: (last.log as Log | null) ?? [] } : null,
  };
}

type Me = { id: string; version: number; level: number; gold: number; name: string };

/** Sign up for the next tournament (the fee is paid now). */
export async function joinTournament(c: Me, now = new Date()) {
  if (c.level < DUEL.minLevel) return jsonError(`Tournaments start at level ${DUEL.minLevel}.`, 400);
  const tier = tierOf(c.level);
  const t = TOURNAMENT.tiers[tier];
  if (c.gold < t.fee) return jsonError(`The fee is ${t.fee} gold. You have ${c.gold}.`, 400);
  const startsAt = nextTournament(now);
  const row = await db.tournament.upsert({ where: { startsAt }, create: { startsAt }, update: {} });
  if (row.status !== "open") return jsonError("That tournament has already started.", 400);
  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, c, { gold: { decrement: t.fee } });
      await tx.tournamentEntry.create({ data: { tournamentId: row.id, characterId: c.id, tier, fee: t.fee } });
    });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") return jsonError("You are already signed up.", 400);
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({
    character: await loadView(c.id, now),
    log: [`You sign up for the tournament (${t.name}) at ${ARENA.name} and pay ${t.fee} gold. It starts at ${startsAt.toISOString().slice(11, 16)} UTC.`],
  });
}

/** Take your name off the list before the start; the fee comes back. */
export async function leaveTournament(c: Me, now = new Date()) {
  const startsAt = nextTournament(now);
  const row = await db.tournament.findUnique({ where: { startsAt } });
  const entry = row && (await db.tournamentEntry.findUnique({ where: { tournamentId_characterId: { tournamentId: row.id, characterId: c.id } } }));
  if (!row || !entry || row.status !== "open") return jsonError("You are not signed up.", 400);
  try {
    await db.$transaction(async (tx) => {
      const del = await tx.tournamentEntry.deleteMany({ where: { tournamentId: row.id, characterId: c.id } });
      if (del.count !== 1) throw new Conflict();
      await saveCharacter(tx, c, { gold: { increment: entry.fee } });
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({ character: await loadView(c.id, now), log: [`You take your name off the list. ${entry.fee} gold comes back.`] });
}
