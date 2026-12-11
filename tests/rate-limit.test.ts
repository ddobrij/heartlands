import { describe, expect, it } from "vitest";
import { allowAction } from "@/server/game/rate-limit";

describe("rate limit", () => {
  it("lets a player act normally but stops a flood", () => {
    const t = 1_000_000;
    for (let i = 0; i < 15; i++) expect(allowAction("p1", t + i)).toBe(true);
    expect(allowAction("p1", t + 20)).toBe(false);
    expect(allowAction("p2", t + 20)).toBe(true);
    expect(allowAction("p1", t + 6_000)).toBe(true);
  });
});
