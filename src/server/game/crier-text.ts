// The Town Crier's news and letters in the reader's language, chosen by the server.
// The browser translates the rest of the game with the dictionary it was loaded with, so a page
// opened before an update does not know fresh news and showed them in English. The server always does.

import { CRIER } from "@/content/arena";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";

type Lang = "en" | "ru" | "es";
const isLang = (s: string): s is Lang => s === "en" || s === "ru" || s === "es";

/** The language chosen in the game (the "lang" cookie), or else the first one the phone or computer asks for that we speak. */
export function requestLang(request: Request): Lang {
  const cookie = /(?:^|;\s*)lang=([a-z]{2})(?:;|$)/.exec(request.headers.get("cookie") ?? "")?.[1];
  if (cookie && isLang(cookie)) return cookie;
  for (const part of (request.headers.get("accept-language") ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return "en";
}

/** A text by the Town Crier in this language. Players' own words, and texts without a translation, stay as they are. */
export function crierText(authorId: string, text: string, lang: Lang): string {
  if (authorId !== CRIER.characterId || lang === "en") return text;
  const dict = lang === "ru" ? RU : ES;
  return Object.hasOwn(dict, text) ? dict[text] : text;
}
