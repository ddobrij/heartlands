import { describe, expect, it } from "vitest";
import { itemKind } from "@/content/item-kinds";

describe("item kinds", () => {
  it("puts every shard with the gems, even the wearable ones", () => {
    for (const k of ["shard_of_luck", "shard_of_knowledge", "shard_of_life", "shard_of_magic", "crystal_shard"]) expect(itemKind(k)).toBe("gem");
    for (const size of ["stone", "boulder", "rock"])
      for (const kind of ["knowledge", "luck"]) expect(itemKind(`${size}_of_${kind}`)).toBe("gem");
  });
  it("keeps worn crystals with rings and amulets", () => {
    expect(itemKind("crystal_of_storms")).toBe("jewel");
  });
});
