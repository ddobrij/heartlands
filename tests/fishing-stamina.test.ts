import { beforeEach, describe, expect, it, vi } from "vitest";
import { worldTile } from "@/server/game/world";
import { NATURE } from "@/content/nature";
import { makeTranslator } from "@/lib/i18n/translate";
import { RU } from "@/lib/i18n/ru";

vi.mock("server-only", () => ({}));
const updateMany = vi.fn(async (_: { data: Record<string, unknown> }) => ({ count: 1 }));
const tx = { character: { updateMany }, inventoryItem: { upsert: vi.fn() } };
vi.mock("@/server/db/client", () => ({ db: { $transaction: (f: (t: unknown) => unknown) => f(tx) } }));
let character: Record<string, unknown>;
vi.mock("@/server/game/load", () => ({ loadAction: async () => ({ character, body: { action: "fish" } }) }));
vi.mock("@/server/game/luck", () => ({ luckyRngFor: async () => ({ int: (a: number) => a, chance: () => false }) }));
vi.mock("@/server/game/place-feed", () => ({ placeNews: vi.fn() }));
vi.mock("@/server/game/tutorial-progress", () => ({ progressTutorial: async () => [] }));
vi.mock("@/server/game/inventory", () => ({ ensureRoom: vi.fn(), BagFull: class extends Error {} }));
vi.mock("@/server/game/view", () => ({ loadView: async () => ({}), Conflict: class extends Error {} }));
const { gatherWild } = await import("@/server/game/gather-actions");

function riverTile() {
  for (let x = -60; x <= 60; x++) for (let y = -60; y <= 60; y++) if (worldTile(x, y).river) return { x, y };
  throw new Error("no river");
}
const hero = (stamina: number) => ({
  id: "h", name: "Kell", version: 1, ...riverTile(), inCity: false, insideMine: null, fight: null, gatherReadyAt: new Date(0),
  stamina, maxStamina: 60, staminaUpdatedAt: new Date(), fishing: 10, xp: 0, level: 5, statPoints: 0, gear: [], art1: null, art2: null, art3: null,
});
const cast = () => gatherWild(new Request("http://localhost/api/wild", { method: "POST" }));

describe("fishing costs stamina", () => {
  beforeEach(() => updateMany.mockClear());

  it("takes 1 stamina for every cast", async () => {
    character = hero(30);
    expect((await cast()).status).toBe(200);
    expect(NATURE.fishStamina).toBe(1);
    expect(updateMany.mock.calls[0][0].data.stamina).toBe(29);
  });

  it("is refused without stamina, and nothing is saved", async () => {
    character = hero(0);
    const res = await cast();
    expect(res.status).toBe(400);
    expect(JSON.stringify(await res.json())).toContain("fishing takes 1 stamina");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("says so in Russian", () => {
    const tr = makeTranslator(RU);
    expect(tr("Fishing 22, 1 stamina")).toBe("Рыбалка 22, выносливость −1");
    expect(tr("Too tired — fishing takes 1 stamina.")).toBe("Слишком устали, чтобы рыбачить. Нужна выносливость: 1.");
  });
});
