import "server-only";
import { FORUM_SECTIONS, PLAYER_SECTIONS, TALK_LIMITS } from "@/content/forum";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { crierText, requestLang } from "./crier-text";
import { loadAction } from "./load";
import { mailBlocked } from "./social-actions";
import { cleanText, isForumSection, waitSeconds } from "./talk";

async function currentCharacter() {
  const player = await getCurrentPlayer();
  if (!player) return null;
  return db.character.findUnique({ where: { playerId: player.id }, select: { id: true, name: true } });
}

const who = { select: { name: true, level: true } } as const;

// ---------- Mail ----------

/** GET /api/mail — inbox and sent (newest first). Opening it marks the inbox read. */
export async function getMail(request: Request) {
  const lang = requestLang(request);
  const me = await currentCharacter();
  if (!me) return jsonError("not logged in", 401);
  const [inbox, sent] = await Promise.all([
    db.message.findMany({ where: { toId: me.id, hiddenByTo: false }, orderBy: { createdAt: "desc" }, take: 40, include: { from: who } }),
    db.message.findMany({ where: { fromId: me.id, hiddenByFrom: false }, orderBy: { createdAt: "desc" }, take: 20, include: { to: who } }),
  ]);
  await db.message.updateMany({ where: { toId: me.id, readAt: null }, data: { readAt: new Date() } });
  return Response.json({
    inbox: inbox.map((m) => {
      // Items, gear or elixirs in the letter: they wait for "Take" (older parcels were delivered at once).
      const holds = (m.parcelItems !== null && Object.keys(m.parcelItems as object).length > 0) || m.parcelGear.length > 0 || m.parcelElixirs > 0;
      return {
        id: m.id,
        name: m.from.name,
        level: m.from.level,
        text: crierText(m.fromId, m.text, lang),
        parcel: m.parcel,
        gold: m.parcelGold,
        waiting: holds && !m.claimedAt,
        taken: holds && !!m.claimedAt,
        at: m.createdAt,
        unread: !m.readAt,
      };
    }),
    sent: sent.map((m) => {
      const holds = (m.parcelItems !== null && Object.keys(m.parcelItems as object).length > 0) || m.parcelGear.length > 0 || m.parcelElixirs > 0;
      return {
        id: m.id,
        name: m.to.name,
        level: m.to.level,
        text: m.text,
        parcel: m.parcel,
        gold: m.parcelGold,
        waiting: holds && !m.claimedAt,
        taken: holds && !!m.claimedAt,
        at: m.createdAt,
      };
    }),
  });
}

/** POST /api/mail — { to: name, text }. */
export async function sendMail(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const text = cleanText(body.text, TALK_LIMITS.messageLength);
  if (!text.ok) return jsonError(text.reason, 400);
  if (typeof body.to !== "string" || !body.to.trim()) return jsonError("Whom to? Type a hero's name.", 400);
  const to = await db.character.findUnique({ where: { nameKey: body.to.trim().toLowerCase() }, select: { id: true, name: true, mailMode: true } });
  if (!to) return jsonError(`There is no hero called "${body.to.trim()}".`, 400);
  if (to.id === character.id) return jsonError("Writing to yourself? Try a diary.", 400);
  const blocked = await mailBlocked(character.id, to);
  if (blocked) return jsonError(blocked, 400);

  const now = new Date();
  const last = await db.message.findFirst({ where: { fromId: character.id }, orderBy: { createdAt: "desc" } });
  const wait = waitSeconds(last?.createdAt, now, TALK_LIMITS.messageCooldownSeconds);
  if (wait > 0) return jsonError(`Not so fast — wait ${wait} s.`, 429);
  const lastHour = await db.message.count({ where: { fromId: character.id, createdAt: { gte: new Date(now.getTime() - 3600_000) } } });
  if (lastHour >= TALK_LIMITS.messagesPerHour) return jsonError("Too many letters this hour. Rest your quill.", 429);

  await db.message.create({ data: { fromId: character.id, toId: to.id, text: text.text } });
  return Response.json({ ok: true, log: [`Letter sent to ${to.name}.`] });
}

/** A letter whose things or gear the receiver has not taken yet: it cannot leave their inbox. */
const holdsParcel = {
  claimedAt: null,
  OR: [{ parcelGear: { isEmpty: false } }, { NOT: { parcelItems: { equals: Prisma.DbNull } } }, { parcelElixirs: { gt: 0 } }],
} satisfies Prisma.MessageWhereInput;

/**
 * POST /api/mail/delete — { id } one letter, or { with: name } the whole correspondence with a hero.
 * It leaves only your own mail: the other hero keeps their copy. A parcel not yet taken stays.
 */
export async function deleteMail(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const me = character.id;

  let inbox: Prisma.MessageWhereInput;
  let sent: Prisma.MessageWhereInput;
  let other: string | null = null;
  if (typeof body.id === "string") {
    inbox = { id: body.id, toId: me };
    sent = { id: body.id, fromId: me };
  } else if (typeof body.with === "string" && body.with.trim()) {
    const hero = await db.character.findUnique({ where: { nameKey: body.with.trim().toLowerCase() }, select: { id: true, name: true } });
    if (!hero) return jsonError(`There is no hero called "${body.with.trim()}".`, 400);
    other = hero.name;
    inbox = { fromId: hero.id, toId: me };
    sent = { fromId: me, toId: hero.id };
  } else return jsonError("Which letters?", 400);

  // Untaken parcels in the inbox stay, or their things would be lost.
  const kept = await db.message.count({ where: { ...inbox, hiddenByTo: false, ...holdsParcel } });
  const [a, b] = await db.$transaction([
    db.message.updateMany({ where: { ...inbox, hiddenByTo: false, NOT: holdsParcel }, data: { hiddenByTo: true, readAt: new Date() } }),
    db.message.updateMany({ where: { ...sent, hiddenByFrom: false }, data: { hiddenByFrom: true } }),
  ]);
  // Letters both heroes deleted are gone for good.
  await db.message.deleteMany({ where: { OR: [{ toId: me }, { fromId: me }], hiddenByTo: true, hiddenByFrom: true } });

  const gone = a.count + b.count;
  const log: string[] = [];
  if (other && (gone > 0 || kept === 0)) log.push(gone > 0 ? `Letters with ${other} deleted: ${gone}.` : `No letters with ${other} to delete.`);
  else if (gone > 0) log.push("Letter deleted.");
  if (kept > 0) log.push(`Letters with a parcel not taken yet stay: ${kept}. Take it into the bag first.`);
  if (!other && gone === 0 && kept === 0) return jsonError("There is no such letter.", 400);
  return Response.json({ ok: true, log });
}

// ---------- Forum ----------

/** GET /api/forum — sections; ?section=key — its topics; ?topic=id — the topic with posts. */
export async function getForum(request: Request) {
  const me = await currentCharacter();
  if (!me) return jsonError("not logged in", 401);
  const lang = requestLang(request);
  const url = new URL(request.url);
  const topicId = url.searchParams.get("topic");
  const section = url.searchParams.get("section");

  if (topicId) {
    const topic = await db.forumTopic.findUnique({
      where: { id: topicId },
      include: { author: who, posts: { orderBy: { createdAt: "asc" }, take: 200, include: { author: who } } },
    });
    if (!topic) return jsonError("No such topic.", 404);
    return Response.json({
      topic: {
        id: topic.id,
        section: topic.section,
        title: crierText(topic.authorId, topic.title, lang),
        posts: topic.posts.map((p) => ({ id: p.id, name: p.author.name, level: p.author.level, text: crierText(p.authorId, p.text, lang), at: p.createdAt })),
      },
    });
  }

  if (section) {
    if (!isForumSection(section)) return jsonError("No such section.", 404);
    const topics = await db.forumTopic.findMany({
      where: { section },
      orderBy: { lastPostAt: "desc" },
      take: 50,
      include: { author: who, _count: { select: { posts: true } } },
    });
    return Response.json({
      topics: topics.map((t) => ({ id: t.id, title: crierText(t.authorId, t.title, lang), name: t.author.name, posts: t._count.posts, lastPostAt: t.lastPostAt })),
    });
  }

  const counts = await db.forumTopic.groupBy({ by: ["section"], _count: { _all: true }, _max: { lastPostAt: true } });
  return Response.json({
    sections: Object.entries(FORUM_SECTIONS).map(([key, s]) => ({
      key,
      ...s,
      topics: counts.find((c) => c.section === key)?._count._all ?? 0,
      lastPostAt: counts.find((c) => c.section === key)?._max.lastPostAt ?? null,
      open: PLAYER_SECTIONS.includes(key as never),
    })),
  });
}

/** POST /api/forum — new topic { section, title, text } or reply { topicId, text }. */
export async function postForum(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const text = cleanText(body.text, TALK_LIMITS.postLength);
  if (!text.ok) return jsonError(text.reason, 400);

  const now = new Date();
  const last = await db.forumPost.findFirst({ where: { authorId: character.id }, orderBy: { createdAt: "desc" } });
  const wait = waitSeconds(last?.createdAt, now, TALK_LIMITS.postCooldownSeconds);
  if (wait > 0) return jsonError(`Not so fast — wait ${wait} s.`, 429);

  if (typeof body.topicId === "string") {
    const topic = await db.forumTopic.findUnique({ where: { id: body.topicId } });
    if (!topic) return jsonError("No such topic.", 404);
    await db.$transaction([
      db.forumPost.create({ data: { topicId: topic.id, authorId: character.id, text: text.text } }),
      db.forumTopic.update({ where: { id: topic.id }, data: { lastPostAt: now } }),
    ]);
    return Response.json({ topicId: topic.id });
  }

  if (!isForumSection(body.section) || !PLAYER_SECTIONS.includes(body.section)) {
    return jsonError("You cannot start topics in this section.", 400);
  }
  const title = cleanText(body.title, TALK_LIMITS.titleLength);
  if (!title.ok) return jsonError(`Title: ${title.reason}`, 400);
  const topic = await db.forumTopic.create({
    data: {
      section: body.section,
      title: title.text.replace(/\n/g, " "),
      authorId: character.id,
      posts: { create: { authorId: character.id, text: text.text } },
    },
  });
  return Response.json({ topicId: topic.id });
}
