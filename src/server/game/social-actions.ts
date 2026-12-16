import "server-only";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { loadAction } from "./load";

const MAIL_MODES = ["all", "friends", "none"] as const;
export type MailMode = (typeof MAIL_MODES)[number];
const ONLINE_MS = 15 * 60_000;

/** Why `fromId` may not send letters or parcels to this hero, or null if allowed. */
export async function mailBlocked(fromId: string, to: { id: string; name: string; mailMode: string }) {
  const theirs = await db.contact.findUnique({ where: { ownerId_targetId: { ownerId: to.id, targetId: fromId } } });
  if (theirs?.kind === "ignore") return `${to.name} does not accept your letters.`;
  if (to.mailMode === "none") return `${to.name}'s mailbox is closed.`;
  if (to.mailMode === "friends" && theirs?.kind !== "friend") return `${to.name} takes letters only from friends.`;
  return null;
}

/** GET /api/contacts — friends, ignore list and your mail status. */
export async function getContacts() {
  const player = await getCurrentPlayer();
  if (!player) return jsonError("not logged in", 401);
  const me = await db.character.findUnique({ where: { playerId: player.id }, select: { id: true, mailMode: true } });
  if (!me) return jsonError("no hero", 400);
  const list = await db.contact.findMany({
    where: { ownerId: me.id },
    orderBy: { createdAt: "asc" },
    include: { target: { select: { name: true, level: true, updatedAt: true } } },
  });
  const now = Date.now();
  const row = (c: (typeof list)[number]) => ({
    name: c.target.name,
    level: c.target.level,
    online: now - c.target.updatedAt.getTime() < ONLINE_MS,
  });
  return Response.json({
    mailMode: me.mailMode,
    friends: list.filter((c) => c.kind === "friend").map(row),
    ignored: list.filter((c) => c.kind === "ignore").map(row),
  });
}

/**
 * POST /api/contacts
 * { action: "add", kind: "friend" | "ignore", name } · { action: "remove", name } · { action: "mailMode", mode }
 */
export async function changeContacts(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;

  if (body.action === "mailMode") {
    if (!MAIL_MODES.includes(body.mode as MailMode)) return jsonError("Unknown mail status.", 400);
    await db.character.update({ where: { id: character.id }, data: { mailMode: body.mode as MailMode } });
    const text = { all: "Everyone can write to you.", friends: "Only friends can write to you.", none: "Your mailbox is closed." }[body.mode as MailMode];
    return Response.json({ ok: true, log: [text] });
  }

  if (typeof body.name !== "string" || !body.name.trim()) return jsonError("Type a hero's name.", 400);
  const target = await db.character.findUnique({ where: { nameKey: body.name.trim().toLowerCase() }, select: { id: true, name: true } });
  if (!target) return jsonError(`There is no hero called "${body.name.trim()}".`, 400);
  if (target.id === character.id) return jsonError("That is you.", 400);

  if (body.action === "add") {
    if (body.kind !== "friend" && body.kind !== "ignore") return jsonError("Friend or ignore?", 400);
    const count = await db.contact.count({ where: { ownerId: character.id } });
    if (count >= 200) return jsonError("Your lists are full (200).", 400);
    await db.contact.upsert({
      where: { ownerId_targetId: { ownerId: character.id, targetId: target.id } },
      create: { ownerId: character.id, targetId: target.id, kind: body.kind },
      update: { kind: body.kind },
    });
    return Response.json({ ok: true, log: [body.kind === "friend" ? `${target.name} is your friend now.` : `You ignore ${target.name}.`] });
  }
  if (body.action === "remove") {
    await db.contact.deleteMany({ where: { ownerId: character.id, targetId: target.id } });
    return Response.json({ ok: true, log: [`${target.name} is off your lists.`] });
  }
  return jsonError("Unknown action.", 400);
}

/** GET /api/heroes?q=ab — up to 8 heroes whose name starts with these letters, the most recently active first (for name hints). */
export async function findHeroes(request: Request) {
  const player = await getCurrentPlayer();
  if (!player) return jsonError("not logged in", 401);
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 24);
  if (!q) return Response.json({ heroes: [] });
  const found = await db.character.findMany({
    where: { nameKey: { startsWith: q }, playerId: { not: player.id }, NOT: { playerId: { startsWith: "system-" } } },
    orderBy: { updatedAt: "desc" },
    take: 8,
    select: { name: true, level: true, updatedAt: true },
  });
  const now = Date.now();
  return Response.json({ heroes: found.map((h) => ({ name: h.name, level: h.level, online: now - h.updatedAt.getTime() < ONLINE_MS })) });
}
