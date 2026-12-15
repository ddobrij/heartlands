import "server-only";
import { ARENA } from "@/content/arena";
import { PLACE, PVP, placeKey, pvpRefusal, pvpSpell } from "@/content/place";
import { COMBAT } from "@/content/monsters";
import { CAPITAL, STAMINA_REGEN_SECONDS } from "@/content/world";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { VITALS_SELECT, hpPeriod, hpRegen, manaPeriod, manaRegen, nearbyView } from "./character-view";
import { SPELLS, SPELL_RULES, isSpellKey, knownSpells, paysStamina, type SpellDef } from "@/content/spells";
import { pvpStrike } from "./duel";
import { duelist } from "./arena-actions";
import { arrowsLeft, spendArrow } from "./fight-actions";
import { wearsBow } from "./smithing";
import { saveCharacter } from "./inventory";
import { AWAKE, sleepingNow } from "./sleep";
import { loadAction } from "./load";
import { regenSettle } from "./regen";
import { serverRng } from "./rng";
import { cleanText, waitSeconds } from "./talk";
import { Conflict, NEARBY_MINUTES, loadView } from "./view";
import { worldTile } from "./world";

type Hero = { id: string; name: string; level: number; inCity: boolean; city: string; x: number; y: number; insideMine: string | null };

/** Tell everyone on this place what the hero did (English; the screen translates it). Never breaks the action itself. */
export async function placeNews(c: Hero, lines: string[]) {
  if (lines.length === 0) return;
  try {
    const place = placeKey(c);
    await db.placeEvent.createMany({ data: lines.map((text) => ({ place, authorId: c.id, name: c.name, level: c.level, kind: "act", text })) });
    // Now and then sweep old events away.
    if (serverRng.chance(5)) await db.placeEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - PLACE.keepHours * 3600_000) } } });
  } catch (err) {
    console.error("placeNews", err);
  }
}

/** Heroes may fight each other everywhere in the wilds and in mines, but not in cities, at the capital's gate or at the arena. */
export function pvpSafe(c: { inCity: boolean; x: number; y: number }) {
  if (c.inCity) return true;
  if (c.x === ARENA.x && c.y === ARENA.y) return true;
  const t = worldTile(c.x, c.y);
  return Boolean(t.capital || t.city);
}

async function nearbyOf(c: Hero, now: Date) {
  const rows = await db.character.findMany({
    where: {
      id: { not: c.id },
      inCity: c.inCity,
      ...(c.inCity ? { city: c.city } : {}),
      x: c.x,
      y: c.y,
      insideMine: c.insideMine,
      fight: { is: null },
      updatedAt: { gte: new Date(now.getTime() - NEARBY_MINUTES * 60_000) },
    },
    select: { id: true, name: true, level: true, ...VITALS_SELECT },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });
  return rows.map((r) => nearbyView(r, now));
}

/** GET /api/place — the feed of this place and who is here. */
export async function getPlace() {
  const player = await getCurrentPlayer();
  if (!player) return jsonError("not logged in", 401);
  const c = await db.character.findUnique({ where: { playerId: player.id } });
  if (!c) return jsonError("no hero", 400);
  const now = new Date();
  const events = await db.placeEvent.findMany({
    where: { place: placeKey(c), createdAt: { gte: new Date(now.getTime() - PLACE.feedMinutes * 60_000) } },
    orderBy: { createdAt: "desc" },
    take: PLACE.feedShown,
  });
  return Response.json({
    pvp: !pvpSafe(c),
    nearby: await nearbyOf(c, now),
    feed: events.map((e) => ({ id: e.id, who: e.authorId, name: e.name, level: e.level, kind: e.kind, text: e.text, at: e.createdAt, mine: e.authorId === c.id })),
  });
}

/** POST /api/place — { action: "say", text } or { action: "attack", id }. */
export async function placeAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character: c, body } = loaded;
  const now = new Date();

  if (body.action === "say") {
    const text = cleanText(body.text, PLACE.sayLength);
    if (!text.ok) return jsonError(text.reason, 400);
    const last = await db.placeEvent.findFirst({ where: { authorId: c.id, kind: "say" }, orderBy: { createdAt: "desc" } });
    const wait = waitSeconds(last?.createdAt, now, PLACE.sayCooldownSeconds);
    if (wait > 0) return jsonError(`Not so fast — wait ${wait} s.`, 429);
    await db.placeEvent.create({ data: { place: placeKey(c), authorId: c.id, name: c.name, level: c.level, kind: "say", text: text.text.replace(/\n+/g, " ") } });
    return Response.json({ ok: true });
  }

  if (body.action === "attack") {
    if (typeof body.id !== "string") return jsonError("Whom?", 400);
    if (c.fight) return jsonError("You are in a fight.", 400);
    const foe = await db.character.findUnique({ where: { id: body.id }, include: { fight: true, gear: true } });
    const here = (await nearbyOf(c, now)).some((n) => n.id === body.id);
    if (!foe || foe.fight || !here) return jsonError("That hero is not here any more.", 400);
    const why = pvpRefusal(c, pvpSafe(c), now);
    if (why) return jsonError(why, 400);

    // A spell or battle strike, if one was chosen: it must be known and paid for.
    let spell: SpellDef | null = null;
    let spend: Record<string, unknown> = {};
    if (body.spell !== undefined && body.spell !== null) {
      if (!isSpellKey(body.spell) || !knownSpells(c).includes(body.spell)) return jsonError("You do not know that spell.", 400);
      spell = SPELLS[body.spell];
      if (!pvpSpell(spell)) return jsonError(`${spell.name} does not work on another hero.`, 400);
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

    // Deep Sleep: a sleeping hero is woken only by a weapon blow.
    if (spell && spell.kind !== "strike" && (await sleepingNow(foe, now))) return jsonError(`${foe.name} is asleep: only a weapon blow wakes them.`, 400);
    if (spell?.kind === "dream") {
      const again = foe.asleepAt ? foe.asleepAt.getTime() + SPELL_RULES.dreamCooldownMinutes * 60_000 - now.getTime() : 0;
      if (again > 0) return jsonError(`${foe.name} shook off a deep sleep not long ago. Try again in ${Math.ceil(again / 60_000)} min.`, 400);
      const landed = serverRng.chance(spell.power);
      try {
        await db.$transaction(async (tx) => {
          await saveCharacter(tx, c, { ...spend, lastPvpAt: now });
          if (!landed) return;
          const upd = await tx.character.updateMany({
            where: { id: foe.id, version: foe.version, fight: { is: null } },
            data: { asleepUntil: new Date(now.getTime() + SPELL_RULES.dreamSeconds * 1000), asleepBy: c.id, asleepPlace: placeKey(c), asleepAt: now, version: { increment: 1 } },
          });
          if (upd.count !== 1) throw new Conflict();
        });
      } catch (err) {
        if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
        throw err;
      }
      await placeNews(c, [landed ? `put ${foe.name} into a deep sleep` : `tried to put ${foe.name} to sleep`]);
      const line = landed
        ? `${spell.name}: ${foe.name} falls into a deep sleep for up to ${SPELL_RULES.dreamSeconds} s. Heal, then wake them with a weapon blow.`
        : `${spell.name}: ${foe.name} shakes it off.`;
      return Response.json({ character: await loadView(c.id, now), log: [line] });
    }

    const mine = regenSettle(hpRegen(c), now, hpPeriod(c));
    const foeHp = regenSettle(hpRegen(foe), now, hpPeriod(foe)).value;
    // A bow shoots one arrow per blow (not with a spell).
    const blowWithBow = (!spell || spell.kind === "strike") && wearsBow(c.gear);
    const arrows = blowWithBow ? await arrowsLeft(c.id) : 0;
    const hit = pvpStrike(duelist(c, arrows, now), duelist(foe, 0, now), spell, serverRng);
    if (arrows > 0) await spendArrow(c.id);
    const left = Math.max(0, foeHp - hit.damage);
    const myHp = Math.min(c.maxHp, mine.value + hit.heal);
    const killed = left === 0;
    const loot = killed ? Math.max(0, foe.gold) : 0;
    // The beaten hero wakes up in the capital's Town Square and may not leave a city for a while.
    const foeData = killed
      ? {
          hp: Math.max(1, Math.ceil(foe.maxHp * COMBAT.reviveHealthShare)),
          hpUpdatedAt: now,
          gold: 0,
          x: 0,
          y: 0,
          inCity: true,
          city: CAPITAL,
          insideMine: null,
          cityLockUntil: new Date(now.getTime() + PVP.cityLockMinutes * 60_000),
        }
      : { hp: left, hpUpdatedAt: now };
    try {
      await db.$transaction(async (tx) => {
        await saveCharacter(tx, c, { ...spend, hp: myHp, hpUpdatedAt: mine.updatedAt, lastPvpAt: now, ...(loot ? { gold: { increment: loot } } : {}) });
        const upd = await tx.character.updateMany({
          where: { id: foe.id, version: foe.version, fight: { is: null } },
          data: { ...foeData, ...(hit.damage > 0 ? AWAKE : {}), version: { increment: 1 } },
        });
        if (upd.count !== 1) throw new Conflict();
        if (killed) {
          await tx.message.create({
            data: {
              fromId: c.id,
              toId: foe.id,
              text: `You were killed by ${c.name}, who took ${loot} of your gold. You woke up in the Town Square and may not leave a city for ${PVP.cityLockMinutes} min.`,
            },
          });
        }
      });
    } catch (err) {
      if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
      throw err;
    }
    await placeNews(c, [killed
        ? `killed ${foe.name}${loot ? `, +${loot} gold` : ""}`
        : spell && hit.damage > 0
          ? `cast ${spell.name} on ${foe.name}: ${hit.damage} damage`
          : hit.damage > 0
            ? `hit ${foe.name} for ${hit.damage}`
            : `attacked ${foe.name} and missed`]);
    const log = [
      hit.line,
      killed ? `${foe.name} falls! You take all their gold: +${loot}.` : `${foe.name}: ${left}/${foe.maxHp} health.`,
    ];
    return Response.json({ character: await loadView(c.id, now), log });
  }

  return jsonError("Unknown action.", 400);
}
