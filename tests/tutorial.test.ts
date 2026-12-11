import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { TUTORIAL, currentTask } from "@/content/tutorial";

describe("newcomer's guide", () => {
  it("walks through every part of the game once", () => {
    const events = TUTORIAL.map((t) => t.event);
    expect(new Set(events).size).toBe(events.length);
    expect(events).toEqual(["kill_city", "leave_city", "kill_wild", "dig_gold", "mine_ore", "forge", "wear", "chat"]);
  });

  it("gives the ore for the forge task before it", () => {
    const mine = TUTORIAL.findIndex((t) => t.event === "mine_ore");
    expect(Object.keys(TUTORIAL[mine].reward.items ?? {}).every((k) => k in ITEMS)).toBe(true);
    expect(mine).toBeLessThan(TUTORIAL.findIndex((t) => t.event === "forge"));
  });

  it("knows the current task and the end", () => {
    expect(currentTask(0)?.event).toBe("kill_city");
    expect(currentTask(TUTORIAL.length)).toBeNull();
    expect(currentTask(-1)).toBeNull();
  });
});
