"use client";

// Up to which message this browser has read the clan chat (for the blue "answered you" letter) and the tavern and house chats (for the yellow "answered you" mark). Kept on the device, per hero.

import { useSyncExternalStore } from "react";

type Room = "clan" | "tavern" | "house";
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

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function unread(seen: number, talk: number[]): number {
  // Before the first visit on this device, only the day before the newest message counts as new.
  const since = seen || (talk[0] ?? 0) - 86_400_000;
  return talk.filter((at) => at > since).length;
}

/** How many of these messages (times, newest first) the hero has not read yet. */
export function useChatFresh(room: Room, hero: string, talk: number[]): number {
  const seen = useSyncExternalStore(
    subscribe,
    () => read(room, hero),
    () => 0,
  );
  return unread(seen, talk);
}

/** Each house chat is read on its own. */
export const houseSeenKey = (hero: string, house: string) => `${hero}:${house}`;

/** How many answers the hero has not read yet in each of these house chats, in the same order. */
export function useHouseFresh(hero: string, houses: { id: string; answers: number[] }[]): number[] {
  // One string for all houses: the store needs a value that stays equal while nothing changes.
  const counts = useSyncExternalStore(
    subscribe,
    () => houses.map((h) => unread(read("house", houseSeenKey(hero, h.id)), h.answers)).join(","),
    () => "",
  );
  return houses.map((_, i) => Number(counts.split(",")[i]) || 0);
}
