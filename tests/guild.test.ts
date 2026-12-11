import { describe, expect, it } from "vitest";
import { guildTasks } from "@/content/guild";
import { ITEMS } from "@/content/items";
import { MONSTERS } from "@/content/monsters";
import { CITY_DEFS, type CityKey } from "@/content/world";
import { countKill } from "@/server/game/guild";

describe("guild tasks", () => {
  it("three real tasks per city per day, the same for everyone", () => {
    for (const city of Object.keys(CITY_DEFS) as CityKey[]) {
      const tasks = guildTasks(city, "2026-12-10");
      expect(tasks).toHaveLength(3);
      expect(guildTasks(city, "2026-12-10")).toEqual(tasks);
      for (const t of tasks) {
        if (t.kind === "hunt") expect(MONSTERS[t.monster!]).toBeDefined();
        else expect(ITEMS[t.item!]).toBeDefined();
        expect(t.xp).toBeGreaterThan(0);
        expect(t.gold).toBeGreaterThan(0);
      }
      expect(tasks[2].prize).toBeDefined();
    }
    expect(guildTasks("hearthmere", "2026-12-11")).not.toEqual(guildTasks("hearthmere", "2026-12-10"));
  });

  it("far cities ask for stronger monsters", () => {
    const near = guildTasks("hearthmere", "2026-12-10")[0];
    const far = guildTasks("duskmoor", "2026-12-10")[0];
    expect(MONSTERS[far.monster!].level).toBeGreaterThan(MONSTERS[near.monster!].level);
  });

  it("kills count only for the right monster", () => {
    const task = { ...guildTasks("hearthmere", "2026-12-10")[0], have: 0 };
    expect(countKill(task, task.monster!)?.task.have).toBe(1);
    expect(countKill(task, "cellar_rat")).toBeNull();
    expect(countKill({ ...task, have: task.need }, task.monster!)).toBeNull();
    expect(countKill(null, "cellar_rat")).toBeNull();
  });
});
