import { describe, expect, it } from "vitest";
import { CRIER } from "@/content/arena";
import { RU } from "@/lib/i18n/ru";
import { crierText, requestLang } from "@/server/game/crier-text";

const ask = (headers: Record<string, string>) => requestLang(new Request("http://x/api/mail", { headers }));
const NEWS = "Realm news: class percent, crafts, a free reset";

describe("the Town Crier speaks the reader's language", () => {
  it("the language chosen in the game comes before the phone's", () => {
    expect(ask({ cookie: "session=abc; lang=ru", "accept-language": "en-US,en;q=0.9" })).toBe("ru");
    expect(ask({ cookie: "slang=ru", "accept-language": "es-ES" })).toBe("es");
  });
  it("without a choice the phone's first language we speak is used", () => {
    expect(ask({ "accept-language": "ru-RU,ru;q=0.9,en-US;q=0.8" })).toBe("ru");
    expect(ask({ "accept-language": "de-DE,es;q=0.8,en;q=0.5" })).toBe("es");
    expect(ask({})).toBe("en");
  });
  it("only the Town Crier's texts are translated, never a player's words", () => {
    expect(crierText(CRIER.characterId, NEWS, "ru")).toBe(RU[NEWS]);
    expect(crierText(CRIER.characterId, NEWS, "en")).toBe(NEWS);
    expect(crierText("some-hero", NEWS, "ru")).toBe(NEWS);
    expect(crierText(CRIER.characterId, "Zzqx", "ru")).toBe("Zzqx");
  });
});
