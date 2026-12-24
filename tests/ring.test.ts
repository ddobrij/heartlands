import { describe, expect, it } from "vitest";
import { RING, RING_WAYS, bossStep, inRing } from "@/content/arena";
import { atGate as gateCheck } from "@/content/arena";
import { ringCoords } from "@/server/game/world";

describe("the Proving Grounds field", () => {
  it("is size × size with the gate inside", () => {
    expect(inRing(1, 1)).toBe(true);
    expect(inRing(RING.size, RING.size)).toBe(true);
    expect(inRing(0, 5)).toBe(false);
    expect(inRing(5, RING.size + 1)).toBe(false);
    expect(inRing(RING.gate.x, RING.gate.y)).toBe(true);
  });

  it("cells are written like the world map, from the middle of the field", () => {
    expect(ringCoords(10, 10)).toBe("0N / 0E");
    expect(ringCoords(12, 3)).toBe("7S / 2E");
    expect(ringCoords(RING.gate.x, RING.gate.y)).toBe("9S / 0E");
    expect(ringCoords(1, RING.size)).toBe("10N / 9W");
  });

  it("the Champion walks one cell and never leaves the field", () => {
    for (let pick = 0; pick < 8; pick++) {
      const s = bossStep(10, 10, (n) => pick % n);
      expect(Math.abs(s.x - 10) <= 1 && Math.abs(s.y - 10) <= 1).toBe(true);
      expect(s.x - 10).toBe(RING_WAYS[s.way].dx);
    }
    // In a corner only three ways are left.
    const ways = new Set<string>();
    for (let pick = 0; pick < 3; pick++) {
      const s = bossStep(1, 1, () => pick);
      expect(inRing(s.x, s.y)).toBe(true);
      ways.add(s.way);
    }
    expect([...ways].sort()).toEqual(["e", "n", "ne"]);
  });
});

describe("leaving and the pauses", () => {
  it("only the gate lets you out", () => {
    expect(gateCheck(RING.gate.x, RING.gate.y)).toBe(true);
    expect(gateCheck(RING.gate.x, RING.gate.y + 1)).toBe(false);
  });
  it("the Champion waits as long as a hero catches breath", () => {
    expect(RING.moveSeconds).toBe(10);
    expect(RING.strikeSeconds).toBe(10);
  });
});
