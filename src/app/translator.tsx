"use client";

// Shows the game in the chosen language. The game itself speaks English;
// this rewrites the text on screen with the dictionary, and keeps doing it
// as the screen changes. Anything inside [data-notr] stays English.

import { useEffect, useState } from "react";
import { makeTranslator } from "@/lib/i18n/translate";

export const LANGUAGES = { en: "English", ru: "Русский", es: "Español" } as const;
export type Lang = keyof typeof LANGUAGES;
const KEY = "lang";

/** The language of the phone or computer, if the game speaks it. */
export function systemLang(): Lang {
  if (typeof navigator === "undefined") return "en";
  for (const l of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const code = (l || "").slice(0, 2).toLowerCase();
    if (code in LANGUAGES) return code as Lang;
  }
  return "en";
}

/** The language the player chose, or else the system's. */
export function currentLang(): Lang {
  if (typeof window === "undefined") return "en";
  const v = window.localStorage.getItem(KEY);
  return v && v in LANGUAGES ? (v as Lang) : systemLang();
}

/** The server answers with the Town Crier's news in this language (src/server/game/crier-text.ts). */
function tellServer(lang: Lang) {
  document.cookie = `${KEY}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

export function setLang(lang: Lang) {
  window.localStorage.setItem(KEY, lang);
  tellServer(lang);
  window.location.reload();
}

/** Translates English game words into the chosen language; null while it loads and when that is English. */
export function useDictionary() {
  const [tr, setTr] = useState<((s: string) => string | null) | null>(null);
  useEffect(() => {
    const lang = currentLang();
    if (lang === "en") return;
    const load = lang === "es" ? import("@/lib/i18n/es").then((m) => m.ES) : import("@/lib/i18n/ru").then((m) => m.RU);
    let live = true;
    void load.then((dict) => live && setTr(() => makeTranslator(dict)));
    return () => {
      live = false;
    };
  }, []);
  return tr;
}

/**
 * For searching by name in the player's language: a function that says whether a
 * name (in English) matches what was typed, in English or in the chosen language.
 */
export function useNameMatch() {
  const tr = useDictionary();
  return (name: string, query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return name.toLowerCase().includes(q) || (tr?.(name) ?? "").toLowerCase().includes(q);
  };
}

const ATTRS = ["title", "placeholder", "aria-label"] as const;
const SKIP = "[data-notr],script,style,textarea,code,pre";
/** A text box's own words are the player's, but its placeholder is ours and gets translated. */
const SKIP_ATTRS = "[data-notr],script,style,code,pre";

export function Translator() {
  useEffect(() => {
    const lang = currentLang();
    document.documentElement.lang = lang;
    tellServer(lang);
    if (lang === "en") return;
    let stop = false;
    let observer: MutationObserver | null = null;

    const load = lang === "es" ? import("@/lib/i18n/es").then((m) => m.ES) : import("@/lib/i18n/ru").then((m) => m.RU);
    void load.then((dict) => {
      if (stop) return;
      const tr = makeTranslator(dict);
      /** The English a text node really holds, and what we wrote into it. */
      const orig = new WeakMap<Text, string>();
      const mine = new WeakMap<Text, string>();
      const origAttr = new WeakMap<Element, Record<string, string>>();

      const english = (t: Text) => {
        const v = t.nodeValue ?? "";
        if (!orig.has(t) || mine.get(t) !== v) orig.set(t, v);
        return orig.get(t)!;
      };
      const write = (t: Text, v: string) => {
        mine.set(t, v);
        if (t.nodeValue !== v) t.nodeValue = v;
      };

      function element(el: Element) {
        if (el.closest(SKIP_ATTRS)) return;
        for (const a of ATTRS) {
          const now = el.getAttribute(a);
          if (now === null) continue;
          const saved = origAttr.get(el) ?? {};
          const mineKey = `${a}:mine`;
          if (saved[mineKey] !== now) saved[a] = now;
          const t = tr(saved[a]);
          if (t !== null) {
            saved[mineKey] = t;
            if (now !== t) el.setAttribute(a, t);
          }
          origAttr.set(el, saved);
        }
        if (el.closest(SKIP)) return;
        const kids = [...el.childNodes];
        const texts = kids.filter((n): n is Text => n.nodeType === Node.TEXT_NODE);
        if (texts.length === 0) return;
        // A link's words without their drawn mark (Act in ui.tsx): the dictionary knows them as "» Hero".
        const mark = el.getAttribute("data-mark");
        const trFirst = (s: string) => {
          const t = mark ? tr(`${mark} ${s}`) : null;
          return t?.startsWith(mark!) ? t.slice(mark!.length).trimStart() : tr(s);
        };
        if (texts.length > 1 && texts.length === kids.length) {
          // A sentence React built from pieces: translate it whole.
          const joined = texts.map(english).join("");
          const t = trFirst(joined);
          if (t !== null) {
            texts.forEach((n, i) => write(n, i === 0 ? t : ""));
            return;
          }
        }
        for (const n of texts) {
          const e = english(n);
          const t = n === kids[0] ? trFirst(e) : tr(e);
          write(n, t ?? e);
        }
      }

      function walk(root: Node) {
        if (root.nodeType === Node.TEXT_NODE) {
          if (root.parentElement) element(root.parentElement);
          return;
        }
        if (!(root instanceof Element)) return;
        element(root);
        root.querySelectorAll("*").forEach(element);
      }

      walk(document.body);
      document.title = tr(document.title) ?? document.title;

      observer = new MutationObserver((records) => {
        const todo = new Set<Node>();
        for (const r of records) {
          if (r.type === "characterData") {
            const t = r.target as Text;
            if (mine.get(t) === t.nodeValue) continue;
            if (t.parentElement) todo.add(t.parentElement);
          } else if (r.type === "attributes") {
            todo.add(r.target);
          } else {
            todo.add(r.target);
            r.addedNodes.forEach((n) => todo.add(n));
          }
        }
        todo.forEach((n) => (n.isConnected ? walk(n) : null));
        observer?.takeRecords();
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    });

    return () => {
      stop = true;
      observer?.disconnect();
    };
  }, []);
  return null;
}
