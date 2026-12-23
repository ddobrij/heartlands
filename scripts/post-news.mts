// Posts src/content/news.ts: the news on the forum, the topic for answers (if there is one), and a letter to every hero.
// Run after the version with the translations is live:
//   npx tsx --env-file=.env scripts/post-news.mts          shows what would be sent
//   npx tsx --env-file=.env scripts/post-news.mts --send   sends it
// Safe to run again: every row has a fixed id, so nobody gets a second letter and only missing ones are added.

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { NEWS } from "../src/content/news";
import { ES } from "../src/lib/i18n/es";
import { RU } from "../src/lib/i18n/ru";

const CRIER = "system-town-crier-hero";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const asks = NEWS.ask ? [NEWS.ask] : [];
try {
  for (const t of [NEWS, ...asks].flatMap((n) => [n.title, n.text])) if (!RU[t] || !ES[t]) throw new Error(`No translation: ${t.slice(0, 60)}`);
  const heroes = await db.character.findMany({ where: { id: { not: CRIER } }, select: { id: true } });
  const letterId = (hero: string) => `${NEWS.id}-${hero}`;
  if (process.argv.includes("--send")) {
    await db.$transaction([
      ...[{ ...NEWS, section: "news" }, ...asks].flatMap((t) => [
        db.forumTopic.createMany({ data: [{ id: t.id, section: t.section, title: t.title, authorId: CRIER }], skipDuplicates: true }),
        db.forumPost.createMany({ data: [{ id: `${t.id}-1`, topicId: t.id, authorId: CRIER, text: t.text }], skipDuplicates: true }),
      ]),
      db.message.createMany({ data: heroes.map((h) => ({ id: letterId(h.id), fromId: CRIER, toId: h.id, text: NEWS.text })), skipDuplicates: true }),
    ]);
  }
  const got = new Set((await db.message.findMany({ where: { id: { in: heroes.map((h) => letterId(h.id)) } }, select: { toId: true } })).map((m) => m.toId));
  const topics = await db.forumTopic.findMany({ where: { id: { in: [NEWS, ...asks].map((n) => n.id) } }, select: { id: true, section: true, posts: { select: { id: true } } } });
  console.log(`Heroes: ${heroes.length}, with the letter: ${got.size}, without: ${heroes.filter((h) => !got.has(h.id)).length}`);
  console.log("Topics:", topics.map((t) => `${t.id} (${t.section}, ${t.posts.length} post)`).join(", ") || "none yet");
} finally {
  await db.$disconnect();
}
