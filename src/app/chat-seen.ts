"use client";

// Up to which message this browser has read the clan chat (for the blue clan mark) and the tavern chat (for the yellow "answered you" mark). Kept on the device, per hero.

import { useSyncExternalStore } from "react";

type Room = "clan" | "tavern";
const key = (room: Room, hero: string) => `hl_${room}_seen:${hero}`;
const listeners = new Set<() => void>();

function read(room: Room, hero: string): number {
  try {
    return Number(localStorage.getItem(key(room, hero))) || 0;
  } catch {
    return 0;
  }
}

/** The hero has read this chat up to this time (the server's time of the newest message). */
export function markChatSeen(room: Room, hero: string, at: number) {
  if (at <= read(room, hero)) return;
  try {
    localStorage.setItem(key(room, hero), String(at));
  } catch {
    // Private mode: the mark just stays.
  }
  listeners.forEach((l) => l());
}

/** How many of these messages (times, newest first) the hero has not read yet. */
export function useChatFresh(room: Room, hero: string, talk: number[]): number {
  const seen = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => read(room, hero),
    () => 0,
  );
  // Before the first visit on this device, only the day before the newest message counts as new.
  const since = seen || (talk[0] ?? 0) - 86_400_000;
  return talk.filter((at) => at > since).length;
}
