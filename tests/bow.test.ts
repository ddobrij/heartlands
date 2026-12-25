import { describe, expect, it, vi } from "vitest";
import { duel, type Duelist } from "@/server/game/duel";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ db: {} }));
const { duelist } = await import("@/server/game/arena-actions");
const { shootArrow, shootsBow } = await import("@/server/game/fight-actions");

const hero = (kind: string) =>
  ({
    id: "h", name: "Kell", level: 40, heroClass: null, mastery: null, strength: 100, agility: 100, attack: 100, defense: 100, energy: 10,
    buffAttack: 0, buffDefense: 0, maxHp: 500, maxMana: 0, maxStamina: 0, art1: null, art2: null, art3: null, spells: [], aura: null, auraUntil: null,
    gear: [{ kind, power: 400, level: 40, equipped: true, durability: 100, gems: [], signature: null, bonus: null, poison: 0, offhand: false }],
  }) as unknown as Parameters<typeof duelist>[0];
/** Always hits, never crits, always the lowest roll. */
const rng = { int: (a: number) => a, chance: () => false };

describe("a bow in fights with heroes, the Champion and castles", () => {
  it("adds its attack and critical chance only with arrows", () => {
    expect(duelist(hero("bow"), 5)).toMatchObject({ attack: 500, critBonus: 10, arrows: 5 });
    expect(duelist(hero("bow"), 0)).toMatchObject({ attack: 100, critBonus: 0 });
    expect(duelist(hero("weapon"), 5)).toMatchObject({ attack: 500, critBonus: 0 });
    expect(duelist(hero("weapon"), 5).arrows).toBeUndefined();
  });

  it("shoots at blows and battle strikes, not at spells", () => {
    expect(shootsBow(hero("bow"), null)).toBe(true);
    expect(shootsBow(hero("bow"), { kind: "strike" })).toBe(true);
    expect(shootsBow(hero("bow"), { kind: "damage" })).toBe(false);
    expect(shootsBow(hero("weapon"), null)).toBe(false);
  });

  it("spends one arrow inside the given transaction, none when the quiver is empty", async () => {
    const updateMany = vi.fn();
    const tx = { inventoryItem: { updateMany } } as unknown as Parameters<typeof shootArrow>[2];
    expect(await shootArrow(hero("bow"), 3, tx)).toEqual([]);
    expect(await shootArrow(hero("bow"), 1, tx)).toEqual(["That was your last arrow!"]);
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect((await shootArrow(hero("bow"), 0, tx))[0]).toContain("no arrows");
    expect(await shootArrow(hero("weapon"), 3, tx)).toEqual([]);
    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it("in a duel shoots one arrow per blow and weakens after the last", () => {
    const foe = { ...duelist(hero("weapon")), name: "Wall", maxHp: 100000, hp: 100000, attack: 1, strength: 1, agility: 1 } as Duelist;
    const r = duel({ ...duelist(hero("bow"), 2), strength: 500 }, foe, rng);
    expect(r.shots).toEqual([2, 0]);
    const hits = r.log.filter((l) => l.startsWith("Kell hits")).map((l) => Number(/: (\d+)/.exec(l)![1]));
    expect(hits.length).toBeGreaterThan(3);
    expect(hits[1]).toBe(hits[0]);
    expect(hits[2]).toBeLessThan(hits[1]);
    const sword = duel(duelist(hero("weapon"), 9), foe, rng);
    expect(sword.shots).toEqual([0, 0]);
  });
});
