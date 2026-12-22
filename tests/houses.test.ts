import { describe, expect, it } from "vitest";
import { HOUSE, chatAskAgainAt, chestSize, cleanHouseName, houseChatAccess, housePaid, housePlots, housePrice, inHouseChat, isHousePlot, sellBackPrice, upgradeCost } from "@/content/houses";
import { BUILDINGS, CITY_DEFS, CITY_RADIUS, type CityKey } from "@/content/world";
import { cityTile } from "@/server/game/world";

const CITIES = Object.keys(CITY_DEFS) as CityKey[];

describe("house plots", () => {
  it("stand along the city wall, never on a building", () => {
    for (const city of CITIES) {
      const plots = housePlots(city);
      expect(plots.length).toBeGreaterThanOrEqual(15);
      for (const p of plots) {
        expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBe(CITY_RADIUS);
        const t = cityTile(p.x, p.y, city);
        expect(t.building).toBeUndefined();
        expect(t.house).toBe(true);
      }
    }
    expect(isHousePlot("hearthmere", BUILDINGS.gate.x, BUILDINGS.gate.y)).toBe(false);
    expect(isHousePlot("hearthmere", 0, 0)).toBe(false);
    expect(isHousePlot("hearthmere", 1, 1)).toBe(false);
    expect(isHousePlot("hearthmere", CITY_RADIUS + 1, 0)).toBe(false);
  });

  it("the capital's engraver is not a house, but the same spot in a town is", () => {
    expect(isHousePlot("hearthmere", BUILDINGS.engraver.x, BUILDINGS.engraver.y)).toBe(false);
    expect(isHousePlot("elmswatch", BUILDINGS.engraver.x, BUILDINGS.engraver.y)).toBe(true);
  });
});

describe("house prices", () => {
  it("every city has a price, the capital is dearest", () => {
    for (const city of CITIES) expect(housePrice(city)).toBeGreaterThan(0);
    expect(Math.max(...CITIES.map(housePrice))).toBe(housePrice("hearthmere"));
  });

  it("upgrades grow, the chest grows, selling back returns half of everything paid", () => {
    expect(chestSize(1)).toBe(HOUSE.chestPerLevel);
    expect(chestSize(HOUSE.maxLevel)).toBe(HOUSE.maxLevel * HOUSE.chestPerLevel);
    expect(upgradeCost("hearthmere", 2)).toBeGreaterThan(upgradeCost("hearthmere", 1));
    expect(housePaid("hearthmere", 1)).toBe(housePrice("hearthmere"));
    expect(housePaid("hearthmere", 3)).toBe(housePrice("hearthmere") + upgradeCost("hearthmere", 1) + upgradeCost("hearthmere", 2));
    expect(sellBackPrice("hearthmere", 1)).toBe(Math.floor(housePrice("hearthmere") * HOUSE.sellBack));
  });
});

describe("house signs", () => {
  it("are trimmed, of sane length and plain characters", () => {
    expect(cleanHouseName("  Дом   у реки ")).toBe("Дом у реки");
    expect(cleanHouseName("ab")).toBeNull();
    expect(cleanHouseName("x".repeat(HOUSE.nameMax + 1))).toBeNull();
    expect(cleanHouseName("<script>")).toBeNull();
    expect(cleanHouseName(42)).toBeNull();
  });
});

describe("the house chat", () => {
  const now = new Date("2026-12-23T12:00:00Z");
  const later = new Date("2026-12-25T12:00:00Z");
  const before = new Date("2026-12-22T11:00:00Z");
  const access = (expiresAt: Date | null, chat: string | null) => houseChatAccess(false, { expiresAt, chat }, now);

  it("the owner and friends with a key are in at once", () => {
    expect(houseChatAccess(true, null, now)).toBe("owner");
    expect(access(null, null)).toBe("friend");
    // A tenant who was turned down and then got a friend's key is in too.
    expect(access(null, "no")).toBe("friend");
  });

  it("a tenant is in only when the owner agreed, and only while the room is paid", () => {
    expect(access(later, null)).toBe("none");
    expect(access(later, "asked")).toBe("asked");
    expect(access(later, "no")).toBe("declined");
    expect(access(later, "in")).toBe("tenant");
    expect(access(before, "in")).toBe("locked");
    expect(access(now, "in")).toBe("locked");
    expect(houseChatAccess(false, null, now)).toBe("locked");
  });

  it("only those let in may read and speak", () => {
    expect((["owner", "friend", "tenant"] as const).every(inHouseChat)).toBe(true);
    expect((["asked", "declined", "none", "locked"] as const).some(inHouseChat)).toBe(false);
  });

  it("after a refusal one waits a day", () => {
    expect(chatAskAgainAt(null, now)).toBeNull();
    expect(chatAskAgainAt(before, now)).toBeNull();
    expect(chatAskAgainAt(now, now)?.getTime()).toBe(now.getTime() + HOUSE.chatAskHours * 3_600_000);
  });
});
