// Game data for characters. Change balance numbers here, not in the logic.

/** Stats of a brand-new level 1 character (our own numbers). */
export const STARTING_STATS = {
  maxHp: 50,
  maxMana: 40,
  maxStamina: 60,
  strength: 20,
  agility: 12,
  attack: 22,
  defense: 14,
  knowledge: 10,
  energy: 10,
} as const;

export const ALIGNMENTS = {
  LIGHT: { label: "Light", description: "Protects the realm and its people." },
  NEUTRAL: { label: "Neutral", description: "Walks their own path." },
  DARK: { label: "Dark", description: "Seeks power at any cost." },
} as const;
export type AlignmentKey = keyof typeof ALIGNMENTS;

/**
 * What one stat point gives. A level-up grants STAT_POINTS_PER_LEVEL points
 * (see src/server/game/leveling.ts).
 */
export const STAT_POINT_EFFECTS = {
  hp: { label: "Health", gives: { maxHp: 5, hp: 5 } },
  mana: { label: "Mana", gives: { maxMana: 5, mana: 5 } },
  stamina: { label: "Stamina", gives: { maxStamina: 5, stamina: 5 } },
  strength: { label: "Strength (+Attack)", gives: { strength: 5, attack: 5 } },
  agility: { label: "Agility (+Defense)", gives: { agility: 5, defense: 5 } },
  energy: { label: "Energy (spell power)", gives: { energy: 5 } },
} as const;
export type StatPointKey = keyof typeof STAT_POINT_EFFECTS;

export const NAME_RULES = {
  minLength: 3,
  maxLength: 16,
  /** Starts with a letter; then letters, digits, "_" or "-". English letters only. */
  pattern: /^[A-Za-z][A-Za-z0-9_-]*$/,
  /** Names players cannot take (checked case-insensitively, also as a prefix). */
  reserved: ["admin", "moderator", "mod", "system", "support", "heartlands", "official", "gm"],
} as const;
