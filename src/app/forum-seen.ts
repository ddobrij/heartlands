"use client";

// When this browser last opened the forum (for the red forum mark). Kept on the device.

import { useSyncExternalStore } from "react";

const KEY = "hl_forum_seen";
const listeners = new Set<() => void>();

function read(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function markForumSeen() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Private mode: the mark just stays.
  }
  listeners.forEach((l) => l());
}

/** The time of the last forum visit (0 before the first one or on the server). */
export function useForumSeen(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => 0,
  );
}
