import { describe, expect, it } from "vitest";
import { ELIXIR_KEY, VIAL_KEY, itemKind } from "@/content/item-kinds";
import { makeTranslator } from "@/lib/i18n/translate";
import { RU } from "@/lib/i18n/ru";
import { ES } from "@/lib/i18n/es";

describe("elixirs by post and at the market", () => {
  it("elixir lots sort under Potions, poison vials under Poisons", () => {
    expect(itemKind(ELIXIR_KEY)).toBe("potion");
    expect(itemKind(VIAL_KEY)).toBe("poison");
  });

  it("the new texts are translated", () => {
    for (const dict of [RU, ES]) {
      const tr = makeTranslator(dict);
      for (const text of [
        "Send gold, things, elixirs and gear to another hero.",
        "Elixirs and poisons",
        "Some of those elixirs are not in your first-aid kit.",
        "The parcel is in your bag now; the elixirs are in your first-aid kit.",
      ])
        expect(tr(text)).toBeTruthy();
      expect(tr("3 Poison Vial [−290] on sale for 50 gold each.")).not.toContain("on sale");
    }
  });
});
