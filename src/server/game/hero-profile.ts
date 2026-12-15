import "server-only";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { getCurrentPlayer } from "@/server/auth/session";
import { classTitle, CLASSES, MASTERIES } from "@/content/classes";
import { ITEMS } from "@/content/items";
import { ARTIFACT_SLOTS } from "@/content/jewels";

/** Players count as online if they acted in the last minutes. */
const ONLINE_MINUTES = 15;

/** GET /api/hero?name= — what anyone may see of a hero: stats, worn gear, crafts. */
export async function getHero(request: Request) {
  if (!(await getCurrentPlayer())) return jsonError("not logged in", 401);
  const name = new URL(request.url).searchParams.get("name")?.trim().toLowerCase() ?? "";
  const h = await db.character.findUnique({
    where: { nameKey: name },
    include: { gear: { where: { equipped: true, stored: null } }, clan: { select: { tag: true, name: true } } },
  });
  if (!h) return jsonError("There is no such hero.", 404);
  const arts = ARTIFACT_SLOTS.map((slot) => (h as unknown as Record<string, string | null>)[slot]).filter(
    (k): k is string => !!k && Object.hasOwn(ITEMS, k),
  );
  return Response.json({
    hero: {
      name: h.name,
      level: h.level,
      title: classTitle(h.heroClass, h.mastery),
      alignment: h.alignment,
      clan: h.clan ? { tag: h.clan.tag, name: h.clan.name } : null,
      online: Date.now() - h.updatedAt.getTime() < ONLINE_MINUTES * 60_000,
      stats: {
        health: h.maxHp,
        mana: h.maxMana,
        strength: h.strength,
        agility: h.agility,
        attack: h.attack,
        defense: h.defense,
        knowledge: h.knowledge,
        energy: h.energy,
      },
      arena: { rating: h.arenaRating },
      crafts: {
        smithing: h.smithing,
        tailoring: h.tailoring,
        carpentry: h.carpentry,
        alchemy: h.alchemy,
        jewelcraft: h.jewelcraft,
        enchanting: h.enchanting,
      },
      gear: h.gear
        .sort((a, b) => b.power - a.power)
        .map((g) => ({ kind: g.kind, name: g.name, title: g.title, power: g.power, grade: g.grade, level: g.level })),
      artifacts: arts.map((k) => ITEMS[k as keyof typeof ITEMS].name),
    },
  });
}

const CRAFT_SKILLS = ["smithing", "tailoring", "carpentry", "alchemy", "jewelcraft", "enchanting"] as const;
export type CraftSkill = (typeof CRAFT_SKILLS)[number];
/** Gathering and wild skills, rated like the crafts. */
const OTHER_SKILLS = ["prospecting", "mining", "delving", "herbalism", "woodcutting", "fishing", "hunting", "taming", "ripper", "treasure"] as const;

/** GET /api/ratings — best crafters in each craft and how many heroes walk each class path. */
export async function getRatings() {
  if (!(await getCurrentPlayer())) return jsonError("not logged in", 401);
  const real = { player: { walletAddress: { startsWith: "0x" } } };
  const crafts = await Promise.all(
    [...CRAFT_SKILLS, ...OTHER_SKILLS].map(async (skill) => {
      const rows = await db.character.findMany({
        where: real,
        orderBy: [{ [skill]: "desc" }, { level: "desc" }],
        take: 10,
        select: { name: true, level: true, [skill]: true },
      });
      return { skill, top: rows.map((r) => ({ name: r.name, level: r.level, value: (r as unknown as Record<string, number>)[skill] })) };
    }),
  );
  const groups = await db.character.groupBy({ by: ["heroClass", "mastery"], where: real, _count: { _all: true }, _max: { level: true } });
  const classes = groups
    .map((g) => ({ title: classTitle(g.heroClass, g.mastery), heroes: g._count._all, best: g._max.level ?? 0, mastery: !!g.mastery }))
    .sort((a, b) => b.heroes - a.heroes);
  const best = await Promise.all(
    [...(Object.keys(CLASSES) as string[]).map((k) => ({ heroClass: k, mastery: null as string | null })), ...(Object.keys(MASTERIES) as string[]).map((k) => ({ heroClass: undefined, mastery: k }))].map(
      async (w) => {
        const top = await db.character.findFirst({
          where: { ...real, ...(w.mastery ? { mastery: w.mastery } : { heroClass: w.heroClass, mastery: null }) },
          orderBy: [{ level: "desc" }, { xp: "desc" }],
          select: { name: true, level: true },
        });
        return top ? { title: classTitle(w.heroClass ?? null, w.mastery), name: top.name, level: top.level } : null;
      },
    ),
  );
  return Response.json({ crafts, classes, leaders: best.filter(Boolean) });
}
