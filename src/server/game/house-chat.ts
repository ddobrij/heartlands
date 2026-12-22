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

/** The house the hero stands at, with its living keys, and where the hero stands with its chat. Null: no one lives here. */
async function chatHere(me: Hero, now: Date) {
  const plot = plotHere(me);
  if (!plot) return null;
  const who = { select: { name: true, level: true } };
  const house = await db.house.findUnique({
    where: { city_x_y: plot },
    include: { owner: who, keys: { where: liveKey(now), include: { character: who }, orderBy: { createdAt: "asc" } } },
  });
  if (!house?.owner) return null;
  const key = house.keys.find((k) => k.characterId === me.id) ?? null;
  return { house, owner: house.owner, key, access: houseChatAccess(house.ownerId === me.id, key, now) };
}

/** GET /api/house/chat — the chat of the house you stand at: who is in it, what was said, and (for the owner) who asks to join. */
export async function getHouseChat() {
  const player = await getCurrentPlayer();
  const me = player && (await db.character.findUnique({ where: { playerId: player.id } }));
  if (!me) return jsonError("not logged in", 401);
  const now = new Date();
  const here = await chatHere(me, now);
  if (!here || here.access === "locked") return jsonError("The door is locked.", 403);
  const { house, owner, key, access } = here;
  // Those outside the chat learn only their own standing, not who is in it or what is said.
  if (!inHouseChat(access)) {
    return Response.json({ access, askAgainAt: access === "declined" ? chatAskAgainAt(key!.chatAskedAt, now) : null, members: [], requests: [], messages: [] });
  }
  const messages = await db.chatMessage.findMany({
    where: { room: houseRoom(house.id) },
    orderBy: { createdAt: "desc" },
    take: CITY.chatShown,
    include: { author: { select: { name: true, level: true, clan: { select: { tag: true } } } } },
  });
  const hero = (k: (typeof house.keys)[number]) => ({ name: k.character.name, level: k.character.level });
  return Response.json({
    access,
    askAgainAt: null,
    members: [
      { ...owner, role: "owner" },
      ...house.keys.filter((k) => !k.expiresAt).map((k) => ({ ...hero(k), role: "friend" })),
      ...house.keys.filter((k) => k.expiresAt && k.chat === "in").map((k) => ({ ...hero(k), role: "tenant" })),
    ],
    requests: access === "owner" ? house.keys.filter((k) => k.expiresAt && k.chat === "asked").map(hero) : [],
    messages: messages.map((m) => ({ id: m.id, name: m.author.name, level: m.author.level, tag: m.author.clan?.tag ?? null, text: m.text, at: m.createdAt })),
  });
}

/**
 * POST /api/house/chat — { action: "say", text }, a tenant's { action: "ask" }, or the owner's
 * { action: "accept" | "decline" | "remove", name }.
 */
export async function houseChatAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const now = new Date();
  const here = await chatHere(character, now);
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
    await db.chatMessage.create({ data: { authorId: character.id, room: houseRoom(house.id), text: text.text.replace(/\n+/g, " ") } });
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
