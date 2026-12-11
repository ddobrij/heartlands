import { describe, expect, it } from "vitest";
import { TOURNAMENT, nextTournament, prizes, tierOf } from "@/content/arena";
import { runBracket } from "@/server/game/tournament-rules";

const rng = { int: (a: number) => a, chance: () => true };
/** The lower number always wins. */
const byNumber = (a: number, b: number) => ({ winner: (a < b ? 0 : 1) as 0 | 1, rounds: 5 });

describe("tournaments", () => {
  it("start at the next scheduled UTC hour", () => {
    expect(nextTournament(new Date("2026-05-01T10:30:00Z")).toISOString()).toBe("2026-05-01T12:00:00.000Z");
    expect(nextTournament(new Date("2026-05-01T12:00:00Z")).toISOString()).toBe("2026-05-01T20:00:00.000Z");
    expect(nextTournament(new Date("2026-05-01T21:00:00Z")).toISOString()).toBe("2026-05-02T12:00:00.000Z");
  });

  it("put heroes into level groups", () => {
    expect(tierOf(3)).toBe(0);
    expect(tierOf(25)).toBe(1);
    expect(tierOf(59)).toBe(2);
    expect(tierOf(120)).toBe(3);
    expect(TOURNAMENT.tiers.every((t, i) => i === 0 || t.from === TOURNAMENT.tiers[i - 1].to + 1)).toBe(true);
  });

  it("a bracket of eight gives one winner, one runner-up and two thirds", () => {
    const r = runBracket([1, 2, 3, 4, 5, 6, 7, 8], byNumber, rng);
    expect(r.places.get(1)).toBe(1);
    expect([...r.places.values()].sort()).toEqual([1, 2, 3, 3]);
    expect(r.bouts.length).toBe(7);
  });

  it("an odd hero waits a round", () => {
    const r = runBracket([1, 2, 3], byNumber, rng);
    expect(r.places.get(1)).toBe(1);
    expect(r.bouts.some((b) => b.b === null)).toBe(true);
    expect([...r.places.values()].filter((p) => p === 2).length).toBe(1);
  });

  it("the whole pot is paid out", () => {
    for (const places of [[1, 2], [1, 2, 3], [1, 2, 3, 3]]) {
      const m = prizes(1000, places);
      const total = places.reduce((s, p) => s + (m.get(p) ?? 0), 0);
      expect(total).toBe(1000);
      expect(m.get(1)!).toBeGreaterThan(m.get(2)!);
    }
  });
});
