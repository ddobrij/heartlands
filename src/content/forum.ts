// Info settings: forum sections and limits. Our own names.

export const FORUM_SECTIONS = {
  news: { name: "Town Crier", description: "News and announcements of the realm." },
  general: { name: "The Common Room", description: "Talk about anything." },
  help: { name: "Help & Questions", description: "Ask how things work. Veterans answer." },
  trade: { name: "Trade Square", description: "Buy, sell and swap goods." },
  ideas: { name: "Ideas & Bugs", description: "What to add or fix in the game." },
} as const;

export type ForumSection = keyof typeof FORUM_SECTIONS;

/** Only these sections can get new topics from players (news is for the team). */
export const PLAYER_SECTIONS: ForumSection[] = ["general", "help", "trade", "ideas"];

export const TALK_LIMITS = {
  messageLength: 500,
  postLength: 1500,
  titleLength: 80,
  /** Seconds between two private messages / two forum posts of one player. */
  messageCooldownSeconds: 3,
  postCooldownSeconds: 10,
  /** At most this many private messages per hour. */
  messagesPerHour: 60,
};

/** The one hero (by lowercase name) who gets a red mark when others post on the forum. */
export const FORUM_WATCHER = "imhustlemaleikum";
