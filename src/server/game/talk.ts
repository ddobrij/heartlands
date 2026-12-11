// Pure helpers for mail and forum (easy to test).

import { FORUM_SECTIONS, type ForumSection } from "@/content/forum";

/** Trimmed text without runs of blank lines, or why it is not allowed. */
export function cleanText(input: unknown, max: number): { ok: true; text: string } | { ok: false; reason: string } {
  if (typeof input !== "string") return { ok: false, reason: "Write something first." };
  const text = input
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text) return { ok: false, reason: "Write something first." };
  if (text.length > max) return { ok: false, reason: `Too long: at most ${max} characters.` };
  return { ok: true, text };
}

/** Seconds still to wait, or 0. */
export function waitSeconds(last: Date | null | undefined, now: Date, cooldownSeconds: number) {
  if (!last) return 0;
  return Math.max(0, Math.ceil((last.getTime() + cooldownSeconds * 1000 - now.getTime()) / 1000));
}

export function isForumSection(value: unknown): value is ForumSection {
  return typeof value === "string" && Object.hasOwn(FORUM_SECTIONS, value);
}
