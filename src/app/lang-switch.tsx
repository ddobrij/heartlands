"use client";

// One tap to change the language: EN · RU · ES, at the top of every screen.

import { useSyncExternalStore } from "react";
import { LANGUAGES, currentLang, setLang, type Lang } from "./translator";

export function LangSwitch() {
  // The language lives in the browser: nothing on the server, the real one after hydration.
  const lang = useSyncExternalStore<Lang | null>(
    () => () => {},
    currentLang,
    () => null,
  );
  if (!lang) return null;
  return (
    <div data-notr translate="no" className="flex gap-1 text-xs" role="group" aria-label="Language">
      {(Object.keys(LANGUAGES) as Lang[]).map((k) => (
        <button
          key={k}
          type="button"
          title={LANGUAGES[k]}
          onClick={() => k !== lang && setLang(k)}
          className={`rounded border px-2 py-1 ${k === lang ? "border-amber-400 text-amber-300" : "border-zinc-700 text-zinc-400 hover:text-zinc-100"}`}
        >
          {k.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
