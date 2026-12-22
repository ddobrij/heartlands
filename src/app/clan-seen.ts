"use client";

// Up to which message this browser has read the clan chat (for the blue clan mark). Kept on the device, per hero.

import { useSyncExternalStore } from "react";

const key = (hero: string) => `hl_clan_seen:${hero}`;
const listeners = new Set<() => void>();

function read(hero: string): number {
  try {
    return Number(localStorage.getItem(key(hero))) || 0;
  } catch {
    return 0;
  }
}

/** The hero has read the clan chat up to this time (the server's time of the newest message). */
export function markClanSeen(hero: string, at: number) {
  if (at <= read(hero)) return;
  try {
    localStorage.setItem(key(hero), String(at));
  } catch {
    // Private mode: the mark just stays.
  }
  listeners.forEach((l) => l());
}

/** How many of these messages (times, newest first) the hero has not read yet. */
export function useClanFresh(hero: string, talk: number[]): number {
  const seen = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => read(hero),
    () => 0,
  );
  // Before the first visit on this device, only the day before the newest message counts as new.
  const since = seen || (talk[0] ?? 0) - 86_400_000;
  return talk.filter((at) => at > since).length;
}
