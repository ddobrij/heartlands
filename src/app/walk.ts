"use client";

// Walking with the direction keys: they keep their place on the screen, and on a computer the keyboard arrows walk too.

import { useEffect } from "react";

const KEYS = { ArrowUp: "n", ArrowDown: "s", ArrowLeft: "w", ArrowRight: "e" } as const;
type Way = (typeof KEYS)[keyof typeof KEYS];

/** The way a pressed key means, or null: not an arrow, held with Ctrl and the like, or typed into a field. */
export function wayOfKey(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "target">): Way | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
  const at = e.target as Partial<HTMLElement> | null;
  if (at?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at?.tagName ?? "")) return null;
  return Object.hasOwn(KEYS, e.key) ? KEYS[e.key as keyof typeof KEYS] : null;
}

/** One press of a keyboard arrow is one step; holding it down does not run, so no stamina is lost by accident. */
export function useArrowKeys(canGo: (way: Way) => boolean, go: (way: Way) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const way = wayOfKey(e);
      if (!way) return;
      e.preventDefault(); // the page itself stays where it is
      if (!e.repeat && canGo(way)) go(way);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

const page = () => document.querySelector<HTMLElement>("[data-game-page]");

/**
 * Called on every step. A scrolled page that gets shorter (fewer lines on the next tile) would be pulled
 * down by the browser, and the direction keys with it: the page keeps at least the height it is scrolled to.
 */
export function holdScroll() {
  const el = page();
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY;
  el.style.minHeight = window.scrollY > 0 ? `${Math.ceil(window.scrollY + window.innerHeight - top)}px` : "";
}

/** Another screen opened: it is as tall as it is. */
export function freeScroll() {
  const el = page();
  if (el) el.style.minHeight = "";
}
