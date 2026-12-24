import "server-only";
import { CITY } from "@/content/city";
import { CLAN, clanRoom } from "@/content/clans";
import { FORUM_WATCHER } from "@/content/forum";
import { db } from "@/server/db/client";
import { VITALS_SELECT, characterView, nearbyView, type MineInfo } from "./character-view";
import { MINES } from "@/content/gathering";
import { streetAnimals } from "./street";
import { CAPITAL } from "@/content/world";
import { treesAround, worldTile, type Regrow } from "./world";
import { harvestKey } from "@/content/nature";

/** Players count as "nearby" if they acted on your tile in the last minutes. */
export const NEARBY_MINUTES = 15;

type Onlooker = { id: string; inCity: boolean; city: string; x: number; y: number; insideMine: string | null; fight: object | null };

/** Who else is on this tile. A hero fighting a monster is out of sight: nobody sees them, and they see nobody, until the fight ends. */
export async function nearbyHeroes(c: Onlooker, now: Date) {
  if (c.fight) return [];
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

/** Re-read a character (with its fight, bag and street) and turn it into the public view. */
export async function loadView(characterId: string, now = new Date()) {
  const fresh = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    include: {
      fight: true,
      items: true,
      gear: { where: { stored: null } },
      bank: true,
      elixirs: { where: { place: "" } },
      treasureMaps: { where: { expiresAt: { gt: now } }, orderBy: { createdAt: "asc" } },
    },
  });
  const street = fresh.inCity && fresh.city === CAPITAL
    ? await streetAnimals(db, fresh.x, fresh.y, now)
    : { animals: [], nextInSeconds: null };
  const mineKey = fresh.inCity ? undefined : worldTile(fresh.x, fresh.y).mine;
  let mine: MineInfo | null = null;
  if (mineKey) {
    const def = MINES[mineKey];
    const row = await db.mine.findUnique({ where: { key: mineKey } });
    const refilled = !row || now.getTime() - row.refilledAt.getTime() >= def.refillHours * 3600_000;
    mine = { key: mineKey, action: def.action, skill: def.skill, stock: refilled ? def.stock : row.stock, max: def.stock };
  }
  const nearby = await nearbyHeroes(fresh, now);
  const unreadMail = await db.message.count({ where: { toId: fresh.id, readAt: null, hiddenByTo: false } });
  // Only the forum watcher: the latest posts by others (the browser counts those newer than its last forum visit).
  const forumPosts =
    fresh.nameKey === FORUM_WATCHER
      ? (
          await db.forumPost.findMany({
            where: { authorId: { not: fresh.id }, createdAt: { gt: new Date(now.getTime() - 30 * 86_400_000) } },
            orderBy: { createdAt: "desc" },
            take: 50,
            select: { createdAt: true, topic: { select: { id: true, section: true } } },
          })
        ).map((p) => ({ at: p.createdAt.getTime(), topicId: p.topic.id, section: p.topic.section }))
      : [];
  // Who answered this hero in the clan chat lately (the browser counts what it has not read yet): the blue letter.
  const clanTalk = fresh.clanId
    ? (
        await db.chatMessage.findMany({
          where: { room: clanRoom(fresh.clanId), replyTo: { authorId: fresh.id }, authorId: { not: fresh.id }, createdAt: { gt: new Date(now.getTime() - 30 * 86_400_000) } },
          orderBy: { createdAt: "desc" },
          take: CITY.chatShown,
          select: { createdAt: true },
        })
      ).map((m) => m.createdAt.getTime())
    : [];
  // Who answered this hero in the tavern chat lately (the browser counts what it has not read yet).
  const tavernReplies = (
    await db.chatMessage.findMany({
      where: { room: "tavern", replyTo: { authorId: fresh.id }, authorId: { not: fresh.id }, createdAt: { gt: new Date(now.getTime() - 30 * 86_400_000) } },
      orderBy: { createdAt: "desc" },
      take: CITY.chatShown,
      select: { createdAt: true },
    })
  ).map((m) => m.createdAt.getTime());
  const clanRequests =
    fresh.clanId && (fresh.clanRank === "leader" || fresh.clanRank === "officer")
      ? await db.clanRequest.count({ where: { clanId: fresh.clanId, createdAt: { gte: new Date(now.getTime() - CLAN.inviteDays * 86_400_000) } } })
      : 0;
  // What grows back: the herbs and the tree on this tile, and the felled trees on the small map around (stumps).
  const regrow: Regrow = { herbs: 0, wood: 0, felled: [] };
  if (!fresh.inCity && !fresh.insideMine) {
    const trees = treesAround(fresh.x, fresh.y);
    const herbs = worldTile(fresh.x, fresh.y).herbs ? [harvestKey("herbs", fresh.x, fresh.y)] : [];
    const keys = [...herbs, ...trees.map((t) => harvestKey("wood", t.x, t.y))];
    const rows = keys.length ? await db.harvest.findMany({ where: { key: { in: keys }, readyAt: { gt: now } } }) : [];
    const left = new Map(rows.map((r) => [r.key, Math.ceil((r.readyAt.getTime() - now.getTime()) / 1000)]));
    regrow.herbs = left.get(harvestKey("herbs", fresh.x, fresh.y)) ?? 0;
    regrow.wood = left.get(harvestKey("wood", fresh.x, fresh.y)) ?? 0;
    regrow.felled = trees.flatMap((t) => {
      const seconds = left.get(harvestKey("wood", t.x, t.y));
      return seconds ? [{ ...t, seconds }] : [];
    });
  }
  // The bank is only in a city: out in the world its gear and elixirs are not read (fewer database calls on every refresh).
  const [bankGear, bankElixirs] = fresh.inCity
    ? await Promise.all([
        db.gear.findMany({ where: { ownerId: fresh.id, stored: "bank" }, orderBy: { power: "desc" } }),
        db.elixir.findMany({ where: { characterId: fresh.id, place: "bank", quantity: { gt: 0 } } }),
      ])
    : [[], []];
  // In a city: is this city's treasure map on the cartographer's counter right now?
  const stall = fresh.inCity ? await db.treasureStall.findUnique({ where: { city: fresh.city } }) : null;
  const treasureMapForSale = !stall || stall.readyAt <= now;
  return characterView({ ...fresh, bankGear, bankElixirs, treasureMapForSale }, now, street, mine, nearby, unreadMail, regrow, clanRequests, forumPosts, clanTalk, tavernReplies);
}

/** Thrown inside a transaction when someone else changed the character first. */
export class Conflict extends Error {}
