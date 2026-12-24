import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/server/db/client", () => ({ db: { character: { findMany } } }));
import { nearbyHeroes } from "@/server/game/view";

const now = new Date("2026-12-24T12:00:00Z");
const me = { id: "me", inCity: false, city: "hearthmere", x: 3, y: -2, insideMine: null, fight: null };

describe("who is in sight on a tile", () => {
  beforeEach(() => findMany.mockReset().mockResolvedValue([]));

  it("a hero fighting a monster sees nobody", async () => {
    expect(await nearbyHeroes({ ...me, fight: { monster: "wolf" } }, now)).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("others see only heroes who are not fighting", async () => {
    await nearbyHeroes(me, now);
    expect(findMany.mock.calls[0][0].where).toMatchObject({ id: { not: "me" }, x: 3, y: -2, fight: { is: null } });
  });
});
