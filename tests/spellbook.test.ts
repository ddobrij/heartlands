import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLASSES } from "@/content/classes";
import { SCROLL_SPELLS, SPELLS, knownSpells, spellSchool, spellText, type SpellDef, type SpellKey } from "@/content/spells";
import { SPELL_ICON, SPELL_PARTS } from "@/content/spell-icons";
import { makeTranslator } from "@/lib/i18n/translate";
import { RU } from "@/lib/i18n/ru";
import { ES } from "@/lib/i18n/es";

const keys = Object.keys(SPELLS) as SpellKey[];

describe("the spellbook in pictures", () => {
  it("every spell has a picture and its file is there", () => {
    for (const k of keys) {
      const file = `public/icons/${SPELL_ICON[k].name}.svg`;
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file, "utf8")).toContain("<path");
    }
  });

  it("no hero sees the same picture on two spells, whatever they learned", () => {
    for (const [heroClass, def] of Object.entries(CLASSES))
      for (const mastery of [null, ...def.masteries]) {
        const names = knownSpells({ level: 999, heroClass, mastery, scrolls: SCROLL_SPELLS }).map((k) => SPELL_ICON[k].name);
        expect(names.filter((n, i) => names.indexOf(n) !== i), `${heroClass} ${mastery}`).toEqual([]);
      }
  });

  it("everything on the page is translated", () => {
    for (const tr of [makeTranslator(RU), makeTranslator(ES)]) {
      const texts = [...Object.values(SPELL_PARTS), "From scrolls", "empty", "Spell power", "About the spellbook", "Close"];
      for (const k of keys) {
        const s: SpellDef = SPELLS[k];
        texts.push(s.name, s.description, spellText(s), spellSchool(s), `level ${s.level}`);
      }
      for (const t of texts) expect(tr(t), t).toBeTruthy();
    }
  });
});
