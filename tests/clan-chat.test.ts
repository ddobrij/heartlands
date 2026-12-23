import { beforeEach, describe, expect, it, vi } from "vitest";

type Line = { id: string; room: string };
const lines: Line[] = [
  { id: "own", room: "clan:c1" },
  { id: "other", room: "clan:c2" },
  { id: "inn", room: "tavern" },
];
const saved: Record<string, unknown>[] = [];
let hero: { id: string; name: string; clanId: string | null };

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  db: {
    chatMessage: {
      findFirst: async ({ where }: { where: { id?: string; room?: string } }) => (where.id ? (lines.find((l) => l.id === where.id && l.room === where.room) ?? null) : null),
      create: async ({ data }: { data: Record<string, unknown> }) => saved.push(data),
    },
  },
}));
vi.mock("@/server/game/load", () => ({ loadAction: async (r: Request) => ({ character: hero, body: await r.json() }) }));
vi.mock("@/server/game/view", () => ({ Conflict: class extends Error {}, loadView: async () => ({}) }));
vi.mock("@/server/game/tutorial-progress", () => ({ progressTutorial: async () => [] }));

const { postChat } = await import("@/server/game/city-actions");
const say = (body: Record<string, unknown>) => postChat(new Request("http://localhost/", { method: "POST", body: JSON.stringify({ text: "Hello", ...body }) }));

describe("answers in the clan chat", () => {
  beforeEach(() => {
    saved.length = 0;
    hero = { id: "h1", name: "Scout", clanId: "c1" };
  });
  it("a line of the hero's own clan can be answered", async () => {
    expect((await say({ room: "clan", replyTo: "own" })).status).toBe(200);
    expect(saved[0]).toMatchObject({ room: "clan:c1", replyToId: "own", authorId: "h1" });
  });
  it("lines of another clan or of the tavern cannot be quoted", async () => {
    for (const id of ["other", "inn"]) expect((await say({ room: "clan", replyTo: id })).status).toBe(404);
    expect((await say({ room: "tavern", replyTo: "own" })).status).toBe(404);
    expect(saved).toEqual([]);
  });
  it("no clan, no clan chat", async () => {
    hero.clanId = null;
    expect((await say({ room: "clan" })).status).toBe(400);
  });
});
