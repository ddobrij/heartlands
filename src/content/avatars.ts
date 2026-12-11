// Hero portraits: our own free set, shown as large symbols in a frame.

export const AVATARS = ["🧙", "🧝", "🧛", "🧟", "🧞", "🥷", "🤺", "🏹", "🛡️", "⚔️", "🐉", "🐺", "🦉", "🦊", "💀", "👑"] as const;

export const isAvatar = (v: unknown): v is (typeof AVATARS)[number] => typeof v === "string" && (AVATARS as readonly string[]).includes(v);
