import { describe, expect, it } from "vitest";
import { CRIER } from "@/content/arena";
import { PLAYER_SECTIONS } from "@/content/forum";
import { NEWS } from "@/content/news";
import { crierText } from "@/server/game/crier-text";

describe("the newest news", () => {
  it("every text comes in Russian and Spanish", () => {
    for (const t of [NEWS, ...(NEWS.ask ? [NEWS.ask] : [])].flatMap((n) => [n.title, n.text])) {
      expect(crierText(CRIER.characterId, t, "ru")).toMatch(/^[А-Яа-я]/);
      expect(crierText(CRIER.characterId, t, "es")).not.toBe(t);
    }
  });
  it("the letter names the topic as it is called in each language, and heroes may answer there", () => {
    if (!NEWS.ask) return;
    for (const lang of ["en", "ru", "es"] as const)
      expect(crierText(CRIER.characterId, NEWS.text, lang)).toContain(crierText(CRIER.characterId, NEWS.ask.title, lang));
    expect(PLAYER_SECTIONS).toContain(NEWS.ask.section);
  });
});
