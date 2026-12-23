import "server-only";
import { CITY } from "@/content/city";
import { chatAskAgainAt, houseChatAccess, houseRoom, inHouseChat } from "@/content/houses";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { liveKey, plotHere, where } from "./house-actions";
import { loadAction } from "./load";
import { cleanText, waitSeconds } from "./talk";
import { loadView } from "./view";

type Hero = { id: string; inCity: boolean; insideMine: string | null; city: string | null; x: number; y: number };

/** The house the hero stands at (or the one with this id), with its living keys, and where the hero stands with its chat. Null: no one lives here. */
async function chatHere(me: Hero, now: Date, id?: string | null) {
  const plot = plotHere(me);
  if (!id && !plot) return null;
  const who = { select: { name: true, level: true } };
  const house = await db.house.findUnique({
    where: id ? { id } : { city_x_y: plot! },
    include: { owner: who, keys: { where: liveKey(now), include: { character: who }, orderBy: { createdAt: "asc" } } },
  });
  if (!house?.owner) return null;
  const key = house.keys.find((k) => k.characterId === me.id) ?? null;
  const present = plot !== null && plot.city === house.city && plot.x === house.x && plot.y === house.y;
  return { house, owner: house.owner, key, present, access: houseChatAccess(house.ownerId === me.id, key, now) };
}

/** The house chats this hero is in (their own house first), with what was said lately and when others answered the hero there. For Info. */
async function myHouseChats(me: Hero, now: Date) {
  const houses = await db.house.findMany({
    where: {
      ownerId: { not: null },
      OR: [{ ownerId: me.id }, { keys: { some: { characterId: me.id, OR: [{ expiresAt: null }, { expiresAt: { gt: now }, chat: "in" }] } } }],
    },
    include: { owner: { select: { name: true } } },
    orderBy: { id: "asc" },
  });
  if (!houses.length) return [];
  const rooms = houses.map((h) => houseRoom(h.id));
  const [recent, answers] = await Promise.all([
    db.chatMessage.groupBy({ by: ["room"], where: { room: { in: rooms }, createdAt: { gte: new Date(now.getTime() - 600_000) } }, _count: { _all: true } }),
    db.chatMessage.findMany({
      where: { room: { in: rooms }, replyTo: { authorId: me.id }, authorId: { not: me.id }, createdAt: { gt: new Date(now.getTime() - 30 * 86_400_000) } },
      orderBy: { createdAt: "desc" },
      take: CITY.chatShown,
      select: { room: true, createdAt: true },
    }),
  ]);
  return houses
    .map((h) => ({
      id: h.id,
      name: h.name,
      owner: h.owner!.name,
      mine: h.ownerId === me.id,
      place: where(h),
      recent: recent.find((r) => r.room === houseRoom(h.id))?._count._all ?? 0,
      answers: answers.filter((a) => a.room === houseRoom(h.id)).map((a) => a.createdAt.getTime()),
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));
}

/**
 * GET /api/house/chat — the chat of the house you stand at: who is in it, what was said, and (for the owner) who asks to join.
 * ?house=<id> — a chat you are in, from anywhere. ?list=1 — the chats you are in.
 */
export async function getHouseChat(request: Request) {
  const player = await getCurrentPlayer();
  const me = player && (await db.character.findUnique({ where: { playerId: player.id } }));
  if (!me) return jsonError("not logged in", 401);
  const now = new Date();
  const query = new URL(request.url).searchParams;
  if (query.get("list")) return Response.json({ houses: await myHouseChats(me, now) });
  const here = await chatHere(me, now, query.get("house"));
  if (!here || here.access === "locked") return jsonError("The door is locked.", 403);
  const { house, owner, key, present, access } = here;
  // Those outside the chat learn only their own standing, not who is in it or what is said.
  if (!inHouseChat(access)) {
    return Response.json({ house: house.id, here: present, access, askAgainAt: access === "declined" ? chatAskAgainAt(key!.chatAskedAt, now) : null, members: [], requests: [], messages: [] });
  }
  const messages = await db.chatMessage.findMany({
    where: { room: houseRoom(house.id) },
    orderBy: { createdAt: "desc" },
    take: CITY.chatShown,
    include: {
      author: { select: { name: true, level: true, clan: { select: { tag: true } } } },
      replyTo: { select: { text: true, author: { select: { name: true } } } },
    },
  });
  const hero = (k: (typeof house.keys)[number]) => ({ name: k.character.name, level: k.character.level });
  return Response.json({
    house: house.id,
    // The talk is open from anywhere; the owner minds the door only at the house.
    here: present,
    access,
    askAgainAt: null,
    members: [
      { ...owner, role: "owner" },
      ...house.keys.filter((k) => !k.expiresAt).map((k) => ({ ...hero(k), role: "friend" })),
      ...house.keys.filter((k) => k.expiresAt && k.chat === "in").map((k) => ({ ...hero(k), role: "tenant" })),
    ],
    requests: access === "owner" ? house.keys.filter((k) => k.expiresAt && k.chat === "asked").map(hero) : [],
    messages: messages.map((m) => ({ id: m.id, name: m.author.name, level: m.author.level, tag: m.author.clan?.tag ?? null, text: m.text, at: m.createdAt, replyTo: m.replyTo && { name: m.replyTo.author.name, text: m.replyTo.text } })),
  });
}

/**
 * POST /api/house/chat — { action: "say", text, replyTo?, house? } (replyTo: the id of the line it answers;
 * house: the chat to speak in from anywhere, else the house you stand at), a tenant's { action: "ask" }, or the owner's
 * { action: "accept" | "decline" | "remove", name }.
 */
export async function houseChatAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const now = new Date();
  // Only words carry from afar; asking in and minding the door happen at the house.
  const here = await chatHere(character, now, body.action === "say" && typeof body.house === "string" ? body.house : null);
  if (!here || here.access === "locked") return jsonError("The door is locked.", 403);
  const { house, key, access } = here;
  const done = async (log: string[]) => Response.json({ character: await loadView(character.id), log });

  if (body.action === "say") {
    if (!inHouseChat(access)) return jsonError("The owner has not let you into the house chat.", 403);
    const text = cleanText(body.text, CITY.chatLength);
    if (!text.ok) return jsonError(text.reason, 400);
    const last = await db.chatMessage.findFirst({ where: { authorId: character.id }, orderBy: { createdAt: "desc" } });
    const wait = waitSeconds(last?.createdAt, now, CITY.chatCooldownSeconds);
    if (wait > 0) return jsonError(`Not so fast — wait ${wait} s.`, 429);
    let replyToId: string | null = null;
    if (typeof body.replyTo === "string") {
      // Only a line of this very house: other talks must not be quoted here.
      const line = await db.chatMessage.findFirst({ where: { id: body.replyTo, room: houseRoom(house.id) }, select: { id: true } });
      if (!line) return jsonError("That message is gone.", 404);
      replyToId = line.id;
    }
    await db.chatMessage.create({ data: { authorId: character.id, replyToId, room: houseRoom(house.id), text: text.text.replace(/\n+/g, " ") } });
    return done([]);
  }

  if (body.action === "ask") {
    if (inHouseChat(access)) return jsonError("You are already in the house chat.", 400);
    if (access === "asked") return jsonError("You have already asked. Wait for the owner.", 400);
    if (access === "declined" && chatAskAgainAt(key!.chatAskedAt, now)) return jsonError("The owner turned you down. Ask again later.", 400);
    const asked = await db.$transaction(async (tx) => {
      // Only the first of two quick taps goes through, so the owner gets one letter.
      const ok = await tx.houseKey.updateMany({
        where: { id: key!.id, expiresAt: { gt: now }, chat: key!.chat, chatAskedAt: key!.chatAskedAt },
        data: { chat: "asked", chatAskedAt: now },
      });
      if (ok.count !== 1) return false;
      await tx.message.create({
        data: { fromId: character.id, toId: house.ownerId!, text: `I would like to join the chat of your house in ${where(house)}. You can let me in inside the house.` },
      });
      return true;
    });
    return asked ? done(["You asked to join the house chat. The owner got a letter."]) : jsonError("Too fast — try again.", 409);
  }

  if (body.action === "accept" || body.action === "decline" || body.action === "remove") {
    if (access !== "owner") return jsonError("Only the owner can do that.", 403);
    const from = body.action === "remove" ? "in" : "asked";
    const tenant = house.keys.find((k) => k.character.name === body.name && k.expiresAt && k.chat === from);
    if (!tenant) return jsonError(from === "in" ? "They are not in the chat." : "This request is gone.", 404);
    const name = tenant.character.name;
    const accept = body.action === "accept";
    const ok = await db.$transaction(async (tx) => {
      const moved = await tx.houseKey.updateMany({
        where: { id: tenant.id, chat: from, house: { ownerId: character.id } },
        // Whoever is shown the door waits a day before asking again.
        data: accept ? { chat: "in" } : { chat: "no", chatAskedAt: now },
      });
      if (moved.count !== 1) return false;
      if (accept)
        await tx.message.create({
          data: { fromId: character.id, toId: tenant.characterId, text: `Welcome to the chat of my house in ${where(house)}! Come in and say hello.` },
        });
      return true;
    });
    if (!ok) return jsonError("Too fast — try again.", 409);
    return done([
      accept ? `${name} is now in the house chat.` : body.action === "decline" ? `You turned down ${name}'s request.` : `${name} is no longer in the house chat.`,
    ]);
  }

  return jsonError("Unknown action.", 400);
}
