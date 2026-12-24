import "server-only";
import { heroSpellPower } from "./smithing";
import { CLAN, clanRoom, clanScore, cleanClanName, cleanClanTag, isLeader, mayInvite, mayKick, rankOf, type ClanRank } from "@/content/clans";
import { SPELLS, knownSpells, type SpellDef, type SpellKey } from "@/content/spells";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { auraNow } from "./auras";
import { hpNow, hpSettle, manaPeriod, manaRegen } from "./character-view";
import { positiveInt } from "./city";
import { saveCharacter, type Tx } from "./inventory";
import { loadAction } from "./load";
import { regenSettle } from "./regen";

import { Conflict, loadView } from "./view";
import { cleanText } from "./talk";
import { atBuilding } from "./world";

export const ONLINE_MINUTES = 15;

/** Thrown inside a transaction with a message for the player. */
class Refuse extends Error {}

async function run(characterId: string, work: (tx: Tx) => Promise<string[]>) {
  try {
    const log = await db.$transaction(work);
    return Response.json({ character: await loadView(characterId), log });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof Refuse) return jsonError(err.message, 400);
    throw err;
  }
}

const inviteFresh = (createdAt: Date, now: Date) => now.getTime() - createdAt.getTime() < CLAN.inviteDays * 86_400_000;
const sameTile = (a: { x: number; y: number; inCity: boolean; city: string }, b: typeof a) =>
  a.x === b.x && a.y === b.y && a.inCity === b.inCity && (!a.inCity || a.city === b.city);

/** The strongest healing spell a hero knows, if any. */
function bestHeal(c: Parameters<typeof knownSpells>[0]): SpellKey | null {
  const heals = knownSpells(c).filter((k) => (SPELLS[k] as SpellDef).kind === "heal");
  if (heals.length === 0) return null;
  return heals.reduce((best, k) => ((SPELLS[k] as SpellDef).power > (SPELLS[best] as SpellDef).power ? k : best));
}

type Member = { id: string; name: string; level: number; clanRank: string; updatedAt: Date };
const RANK_ORDER: Record<ClanRank, number> = { leader: 0, officer: 1, member: 2 };
const byRank = (a: { rank: ClanRank; level: number }, b: { rank: ClanRank; level: number }) => RANK_ORDER[a.rank] - RANK_ORDER[b.rank] || b.level - a.level;
const isOnline = (m: Member, now: Date) => now.getTime() - m.updatedAt.getTime() < ONLINE_MINUTES * 60_000;

/** GET /api/clan?tag=XYZ — any clan as others see it: leader, deputies, members, and whether you may ask to join. */
async function publicClan(me: { id: string; clanId: string | null }, tag: string, now: Date) {
  const row = await db.clan.findUnique({
    where: { tag: tag.toUpperCase() },
    include: { members: { select: { id: true, name: true, level: true, clanRank: true, updatedAt: true, arenaWins: true } } },
  });
  if (!row) return jsonError("No such clan.", 404);
  const asked = await db.clanRequest.findUnique({ where: { clanId_characterId: { clanId: row.id, characterId: me.id } } });
  return Response.json({
    view: {
      id: row.id,
      name: row.name,
      tag: row.tag,
      score: clanScore(row.members),
      description: row.description,
      rules: row.rules,
      founded: row.createdAt,
      castles: (await db.castle.count({ where: { ownerClanId: row.id } })),
      members: row.members
        .map((m) => ({ name: m.name, level: m.level, rank: rankOf(m.clanRank), online: isOnline(m, now) }))
        .sort(byRank),
      mine: me.clanId === row.id,
      asked: Boolean(asked && inviteFresh(asked.createdAt, now)),
    },
  });
}

/** GET /api/clan — my clan (members, treasury, requests), my invitations and requests, and the clan rating. */
export async function getClan(request: Request) {
  const player = await getCurrentPlayer();
  if (!player) return jsonError("not logged in", 401);
  const me = await db.character.findUnique({ where: { playerId: player.id } });
  if (!me) return jsonError("Create a character first.", 404);
  const now = new Date();
  const tag = new URL(request.url).searchParams.get("tag");
  if (tag) return publicClan(me, tag, now);

  const clans = await db.clan.findMany({ include: { members: { select: { level: true, arenaWins: true } } } });
  const top = clans
    .map((c) => ({ name: c.name, tag: c.tag, members: c.members.length, score: clanScore(c.members) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  let clan = null;
  if (me.clanId) {
    const row = await db.clan.findUnique({ where: { id: me.clanId }, include: { members: true } });
    if (row && row.members.length > 0 && !row.members.some((m) => m.clanRank === "leader")) {
      // The leader is gone (their hero was deleted): the strongest officer, else the strongest member, takes over.
      const heir = [...row.members].sort((a, b) => Number(b.clanRank === "officer") - Number(a.clanRank === "officer") || b.level - a.level)[0];
      await db.character.update({ where: { id: heir.id }, data: { clanRank: "leader" } });
      heir.clanRank = "leader";
    }
    if (row) {
      const requests = mayInvite(rankOf(me.clanRank))
        ? (await db.clanRequest.findMany({ where: { clanId: row.id }, include: { character: true }, orderBy: { createdAt: "asc" } }))
            .filter((r) => inviteFresh(r.createdAt, now))
            .map((r) => ({ name: r.character.name, level: r.character.level, at: r.createdAt, inClan: Boolean(r.character.clanId) }))
        : [];
      clan = {
        requests,
        id: row.id,
        name: row.name,
        tag: row.tag,
        treasury: row.treasury,
        description: row.description,
        rules: row.rules,
        score: clanScore(row.members),
        members: row.members
          .map((m) => ({
            name: m.name,
            level: m.level,
            rank: rankOf(m.clanRank),
            online: isOnline(m, now),
            here: m.id !== me.id && sameTile(m, me),
            hp: hpNow(m, now),
            maxHp: m.maxHp,
            me: m.id === me.id,
          }))
          .sort(byRank),
      };
    }
  }
  const invites = me.clanId
    ? []
    : (await db.clanInvite.findMany({ where: { characterId: me.id }, include: { clan: true }, orderBy: { createdAt: "desc" } }))
        .filter((i) => inviteFresh(i.createdAt, now))
        .map((i) => ({ clanId: i.clanId, name: i.clan.name, tag: i.clan.tag }));

  const asked = me.clanId
    ? []
    : (await db.clanRequest.findMany({ where: { characterId: me.id }, include: { clan: true } }))
        .filter((r) => inviteFresh(r.createdAt, now))
        .map((r) => r.clan.tag);

  return Response.json({ clan, rank: rankOf(me.clanRank), invites, asked, top, heal: bestHeal(me) });
}

/** POST /api/clan — { action, … }: found, invite, accept, decline, request, cancel_request, approve, reject, write, leave, kick, promote, demote, lead, deposit, withdraw, disband, heal. */
export async function clanAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character: me, body } = loaded;
  const now = new Date();
  const rank = rankOf(me.clanRank);
  const action = body.action;

  if (action === "found") {
    if (me.clanId) return jsonError("You are already in a clan.", 400);
    if (me.fight) return jsonError("You are in a fight!", 400);
    if (!atBuilding(me, "guild")) return jsonError("Clans are founded in a Guild Hall.", 400);
    if (me.level < CLAN.foundLevel) return jsonError(`You need level ${CLAN.foundLevel} to found a clan.`, 400);
    if (me.gold < CLAN.foundPrice) return jsonError(`Founding a clan costs ${CLAN.foundPrice} gold. You have ${me.gold}.`, 400);
    const name = cleanClanName(body.name);
    if (!name.ok) return jsonError(name.reason, 400);
    const tag = cleanClanTag(body.tag);
    if (!tag.ok) return jsonError(tag.reason, 400);
    const taken = await db.clan.findFirst({ where: { OR: [{ name: { equals: name.name, mode: "insensitive" } }, { tag: tag.tag }] } });
    if (taken) return jsonError(taken.tag === tag.tag ? `The tag [${tag.tag}] is taken.` : "A clan with that name already exists.", 400);
    return run(me.id, async (tx) => {
      const clan = await tx.clan.create({ data: { name: name.name, tag: tag.tag } });
      await saveCharacter(tx, me, { gold: { decrement: CLAN.foundPrice }, clanId: clan.id, clanRank: "leader" });
      await tx.clanInvite.deleteMany({ where: { characterId: me.id } });
      await tx.clanRequest.deleteMany({ where: { characterId: me.id } });
      countGold(["spent", "clan_founding", CLAN.foundPrice]);
      return [`You found the clan [${clan.tag}] ${clan.name}. You are its leader.`];
    });
  }

  if (action === "accept" || action === "decline") {
    if (typeof body.clanId !== "string") return jsonError("Which clan?", 400);
    const invite = await db.clanInvite.findUnique({ where: { clanId_characterId: { clanId: body.clanId, characterId: me.id } }, include: { clan: true } });
    if (!invite || !inviteFresh(invite.createdAt, now)) return jsonError("That invitation is gone.", 400);
    if (action === "decline") {
      return run(me.id, async (tx) => {
        await tx.clanInvite.delete({ where: { id: invite.id } });
        return [`You turn down the invitation of [${invite.clan.tag}] ${invite.clan.name}.`];
      });
    }
    if (me.clanId) return jsonError("Leave your clan first.", 400);
    return run(me.id, async (tx) => {
      await saveCharacter(tx, me, { clanId: invite.clanId, clanRank: "member" });
      await tx.clanInvite.deleteMany({ where: { characterId: me.id } });
      await tx.clanRequest.deleteMany({ where: { characterId: me.id } });
      return [`You join the clan [${invite.clan.tag}] ${invite.clan.name}!`];
    });
  }

  if (action === "request" || action === "cancel_request") {
    if (typeof body.tag !== "string") return jsonError("Which clan?", 400);
    const target = await db.clan.findUnique({ where: { tag: body.tag.toUpperCase() } });
    if (!target) return jsonError("No such clan.", 404);
    if (action === "cancel_request") {
      return run(me.id, async (tx) => {
        await tx.clanRequest.deleteMany({ where: { clanId: target.id, characterId: me.id } });
        return [`You take back your request to [${target.tag}] ${target.name}.`];
      });
    }
    if (me.clanId) return jsonError("Leave your clan first.", 400);
    const heads = await db.character.findMany({ where: { clanId: target.id, clanRank: { in: ["leader", "officer"] } }, select: { id: true } });
    return run(me.id, async (tx) => {
      await tx.clanRequest.upsert({
        where: { clanId_characterId: { clanId: target.id, characterId: me.id } },
        create: { clanId: target.id, characterId: me.id },
        update: { createdAt: now },
      });
      // The leader and the deputies hear of it by letter.
      if (heads.length > 0) {
        await tx.message.createMany({
          data: heads.map((h) => ({
            fromId: me.id,
            toId: h.id,
            text: `I ask to join the clan [${target.tag}] ${target.name} (level ${me.level}). Answer under Info → Clan → Requests.`,
          })),
        });
      }
      return [`You ask to join [${target.tag}] ${target.name}. The leader will answer.`];
    });
  }

  // Everything below needs a clan.
  if (!me.clanId) return jsonError("You are not in a clan.", 400);
  const clanId = me.clanId;
  const clan = await db.clan.findUnique({ where: { id: clanId } });
  if (!clan) return jsonError("Your clan is gone.", 400);

  const findMember = async (name: unknown) => {
    if (typeof name !== "string" || !name.trim()) return null;
    return db.character.findUnique({ where: { nameKey: name.trim().toLowerCase() } });
  };

  if (action === "invite") {
    if (!mayInvite(rank)) return jsonError("Only the leader and deputies invite.", 400);
    const target = await findMember(body.name);
    if (!target) return jsonError("No hero by that name.", 404);
    if (target.id === me.id) return jsonError("You are already here.", 400);
    if (target.clanId) return jsonError(`${target.name} is already in a clan.`, 400);
    return run(me.id, async (tx) => {
      await tx.clanInvite.upsert({
        where: { clanId_characterId: { clanId, characterId: target.id } },
        create: { clanId, characterId: target.id },
        update: { createdAt: now },
      });
      await tx.message.create({
        data: {
          fromId: me.id,
          toId: target.id,
          text: `I invite you to the clan [${clan.tag}] ${clan.name}. Answer under Info → Clan.`,
        },
      });
      return [`You invite ${target.name} to the clan. A letter goes out.`];
    });
  }

  if (action === "approve" || action === "reject") {
    if (!mayInvite(rank)) return jsonError("Only the leader and deputies answer requests.", 400);
    const target = await findMember(body.name);
    if (!target) return jsonError("No hero by that name.", 404);
    const req = await db.clanRequest.findUnique({ where: { clanId_characterId: { clanId, characterId: target.id } } });
    if (!req || !inviteFresh(req.createdAt, now)) return jsonError("That request is gone.", 400);
    if (action === "reject") {
      return run(me.id, async (tx) => {
        await tx.clanRequest.delete({ where: { id: req.id } });
        await tx.message.create({ data: { fromId: me.id, toId: target.id, text: `Your request to join [${clan.tag}] ${clan.name} is declined.` } });
        return [`You decline ${target.name}'s request.`];
      });
    }
    if (target.clanId) {
      await db.clanRequest.delete({ where: { id: req.id } });
      return jsonError(`${target.name} has already joined a clan.`, 400);
    }
    return run(me.id, async (tx) => {
      const joined = await tx.character.updateMany({ where: { id: target.id, clanId: null }, data: { clanId, clanRank: "member" } });
      if (joined.count !== 1) throw new Refuse(`${target.name} has already joined a clan.`);
      await tx.clanRequest.deleteMany({ where: { characterId: target.id } });
      await tx.clanInvite.deleteMany({ where: { characterId: target.id } });
      await tx.message.create({ data: { fromId: me.id, toId: target.id, text: `Welcome to the clan [${clan.tag}] ${clan.name}!` } });
      return [`${target.name} joins the clan!`];
    });
  }

  if (action === "write") {
    if (!mayInvite(rank)) return jsonError("Only the leader and deputies write the description and rules.", 400);
    const field = (v: unknown, max: number, what: string) => {
      if (v === undefined || v === null || (typeof v === "string" && !v.trim())) return { ok: true as const, text: null };
      const t = cleanText(v, max);
      return t.ok ? { ok: true as const, text: t.text } : { ok: false as const, reason: `${what}: ${t.reason}` };
    };
    const description = field(body.description, CLAN.descriptionMax, "Description");
    if (!description.ok) return jsonError(description.reason, 400);
    const rules = field(body.rules, CLAN.rulesMax, "Rules");
    if (!rules.ok) return jsonError(rules.reason, 400);
    return run(me.id, async (tx) => {
      await tx.clan.update({ where: { id: clanId }, data: { description: description.text, rules: rules.text } });
      return ["The clan's description and rules are saved."];
    });
  }

  if (action === "leave") {
    const others = await db.character.count({ where: { clanId, id: { not: me.id } } });
    if (isLeader(rank) && others > 0) return jsonError("Hand the clan to another member first, or disband it.", 400);
    return run(me.id, async (tx) => {
      if (others === 0) {
        await saveCharacter(tx, me, { clanId: null, clanRank: "member", gold: { increment: clan.treasury } });
        await tx.chatMessage.deleteMany({ where: { room: clanRoom(clanId) } });
        await tx.clan.delete({ where: { id: clanId } });
        return [`You were the last one. The clan [${clan.tag}] ${clan.name} is no more${clan.treasury ? `; you take its ${clan.treasury} gold` : ""}.`];
      }
      await saveCharacter(tx, me, { clanId: null, clanRank: "member" });
      return [`You leave the clan [${clan.tag}] ${clan.name}.`];
    });
  }

  if (action === "kick" || action === "promote" || action === "demote" || action === "lead") {
    const target = await findMember(body.name);
    if (!target || target.clanId !== clanId) return jsonError("No such hero in your clan.", 404);
    if (target.id === me.id) return jsonError("Choose someone else.", 400);
    const theirs = rankOf(target.clanRank);
    if (action === "kick") {
      if (!mayKick(rank, theirs)) return jsonError("You cannot remove them.", 400);
      return run(me.id, async (tx) => {
        await tx.character.update({ where: { id: target.id }, data: { clanId: null, clanRank: "member" } });
        return [`${target.name} is no longer in the clan.`];
      });
    }
    if (!isLeader(rank)) return jsonError("Only the leader can do that.", 400);
    if (action === "promote" || action === "demote") {
      const to: ClanRank = action === "promote" ? "officer" : "member";
      if (theirs === to) return jsonError(`${target.name} already is that.`, 400);
      return run(me.id, async (tx) => {
        await tx.character.update({ where: { id: target.id }, data: { clanRank: to } });
        return [action === "promote" ? `${target.name} is now a deputy.` : `${target.name} is a member again.`];
      });
    }
    return run(me.id, async (tx) => {
      await tx.character.update({ where: { id: target.id }, data: { clanRank: "leader" } });
      await saveCharacter(tx, me, { clanRank: "officer" });
      return [`${target.name} now leads the clan. You stay on as a deputy.`];
    });
  }

  if (action === "deposit") {
    const gold = positiveInt(body.gold);
    if (!gold) return jsonError("How much gold?", 400);
    if (me.gold < gold) return jsonError(`You have only ${me.gold} gold.`, 400);
    return run(me.id, async (tx) => {
      await saveCharacter(tx, me, { gold: { decrement: gold } });
      await tx.clan.update({ where: { id: clanId }, data: { treasury: { increment: gold } } });
      countGold(["passed", "clan_treasury", gold]);
      return [`You put ${gold} gold into the clan treasury.`];
    });
  }

  if (action === "withdraw") {
    if (!isLeader(rank)) return jsonError("Only the leader takes gold from the treasury.", 400);
    const gold = positiveInt(body.gold);
    if (!gold) return jsonError("How much gold?", 400);
    return run(me.id, async (tx) => {
      const taken = await tx.clan.updateMany({ where: { id: clanId, treasury: { gte: gold } }, data: { treasury: { decrement: gold } } });
      if (taken.count !== 1) throw new Refuse(`The treasury holds only ${clan.treasury} gold.`);
      await saveCharacter(tx, me, { gold: { increment: gold } });
      return [`You take ${gold} gold from the clan treasury.`];
    });
  }

  if (action === "disband") {
    if (!isLeader(rank)) return jsonError("Only the leader can disband the clan.", 400);
    if (body.confirm !== clan.tag) return jsonError(`Type the clan tag ${clan.tag} to confirm.`, 400);
    return run(me.id, async (tx) => {
      await saveCharacter(tx, me, { clanId: null, clanRank: "member", gold: { increment: clan.treasury } });
      await tx.character.updateMany({ where: { clanId }, data: { clanId: null, clanRank: "member" } });
      await tx.chatMessage.deleteMany({ where: { room: clanRoom(clanId) } });
      await tx.clan.delete({ where: { id: clanId } });
      return [`The clan [${clan.tag}] ${clan.name} is disbanded${clan.treasury ? `; its ${clan.treasury} gold goes to you` : ""}.`];
    });
  }

  if (action === "heal") {
    if (me.fight) return jsonError("You are in a fight!", 400);
    const target = await findMember(body.name);
    if (!target || target.clanId !== clanId || target.id === me.id) return jsonError("Heal whom? Only a clanmate.", 400);
    if (!sameTile(target, me)) return jsonError(`${target.name} is not here. Stand on the same tile.`, 400);
    const key = bestHeal(me);
    if (!key) return jsonError("You know no healing spell.", 400);
    const s: SpellDef = SPELLS[key];
    const mana = regenSettle(manaRegen(me), now, manaPeriod(me));
    if (mana.value < s.cost) return jsonError(`You need ${s.cost} mana.`, 400);
    const theirHp = hpSettle(target, now);
    if (theirHp.value >= target.maxHp) return jsonError(`${target.name} is not hurt.`, 400);
    const power = heroSpellPower(me, auraNow(me, now)?.magic ?? 0);
    const amount = Math.min(target.maxHp - theirHp.value, Math.max(1, Math.round(s.power * power)));
    return run(me.id, async (tx) => {
      await saveCharacter(tx, me, { mana: mana.value - s.cost, manaUpdatedAt: mana.updatedAt });
      await saveCharacter(tx, target, { hp: theirHp.value + amount, hpUpdatedAt: theirHp.updatedAt });
      return [`${s.name}: you heal ${target.name} for ${amount} health.`];
    });
  }

  return jsonError("What do you want to do?", 400);
}
