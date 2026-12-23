import { describe, expect, it, vi } from "vitest";
import { SIGNATURES } from "@/content/runes";

const saved: Record<string, unknown>[] = [];
const piece = { id: "g1", kind: "armor", name: "Plain Mail", power: 100, level: 100, gems: [], signature: null, tempered: 0, poison: 0, listed: false, equipped: false };
const hero = { id: "h1", name: "Smith", heroClass: "wildborn", mastery: null, enchanting: 2000, jewelcraft: 100, fight: null };

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({
  db: {
    gear: { findFirst: async () => piece },
    $transaction: async (work: (tx: unknown) => Promise<void>) =>
      work({ gear: { updateMany: async ({ data }: { data: Record<string, unknown> }) => (saved.push(data), { count: 1 }) } }),
  },
}));
vi.mock("@/server/game/load", () => ({ loadAction: async (r: Request) => ({ character: hero, body: await r.json() }) }));
vi.mock("@/server/game/world", async (real) => ({ ...(await real<object>()), atBuilding: () => true }));
vi.mock("@/server/game/luck", () => ({ luckyTriesFor: async () => ({ chance: () => true }), luckyRngFor: async () => ({ chance: () => true }) }));
vi.mock("@/server/game/rng", () => ({ serverRng: { chance: () => false, int: (a: number) => a } }));
vi.mock("@/server/game/view", () => ({ Conflict: class extends Error {}, loadView: async () => ({}) }));
vi.mock("@/server/game/inventory", async (real) => ({ ...(await real<object>()), saveCharacter: async () => {}, takeItems: async () => {}, giveItems: async () => {} }));

const { jeweller } = await import("@/server/game/jewel-actions");

describe("signing for another class", () => {
  it("a Wildborn signs armour for every class and mastery", async () => {
    const words = SIGNATURES.filter((s) => s.cls && s.kinds.includes("armor"));
    expect(words.some((s) => s.cls !== "wildborn")).toBe(true);
    for (const s of words) {
      const res = await jeweller(new Request("http://localhost/", { method: "POST", body: JSON.stringify({ action: "sign", word: s.word, gearId: "g1" }) }));
      expect(res.status, s.word).toBe(200);
      expect(saved.at(-1)).toMatchObject({ signature: s.word, signedBy: "Smith", level: 100 });
    }
  });
});
