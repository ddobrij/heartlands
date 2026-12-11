// Character rules: names, starting stats, experience and stat points.
// Pure functions (no database), so they are easy to test.

import {
  ALIGNMENTS,
  NAME_RULES,
  STARTING_STATS,
  STAT_POINT_EFFECTS,
  type AlignmentKey,
  type StatPointKey,
} from "@/content/character";
import { MAX_LEVEL, STAT_POINTS_PER_LEVEL, levelForXp } from "./leveling";

export type NameCheck = { ok: true; name: string; nameKey: string } | { ok: false; reason: string };

/** Checks a character name and returns its display form and unique key. */
export function checkCharacterName(input: unknown): NameCheck {
  if (typeof input !== "string") return { ok: false, reason: "Enter a name." };
  const name = input.trim();
  if (name.length < NAME_RULES.minLength || name.length > NAME_RULES.maxLength) {
    return {
      ok: false,
      reason: `Name must be ${NAME_RULES.minLength}–${NAME_RULES.maxLength} characters.`,
    };
  }
  if (!NAME_RULES.pattern.test(name)) {
    return {
      ok: false,
      reason: "Use English letters, digits, _ or -, starting with a letter.",
    };
  }
  const nameKey = name.toLowerCase();
  const reserved = NAME_RULES.reserved.some((word) =>
    word.length >= 5 ? nameKey.includes(word) : nameKey === word,
  );
  if (reserved) return { ok: false, reason: "This name is reserved." };
  return { ok: true, name, nameKey };
}

export function isAlignment(value: unknown): value is AlignmentKey {
  return typeof value === "string" && Object.hasOwn(ALIGNMENTS, value);
}

/** All stat fields of a new character, at full health/mana/stamina. */
export function startingStats() {
  const s = STARTING_STATS;
  return {
    ...s,
    hp: s.maxHp,
    mana: s.maxMana,
    stamina: s.maxStamina,
  };
}

export type ProgressState = { level: number; xp: number; statPoints: number };

/**
 * Adds experience. Each new level grants stat points.
 * Returns the new state and how many levels were gained.
 */
export function addExperience(state: ProgressState, gained: number) {
  if (!Number.isInteger(gained) || gained < 0) {
    throw new Error(`Invalid XP amount: ${gained}`);
  }
  const xp = state.xp + gained;
  const level = Math.min(levelForXp(xp), MAX_LEVEL);
  const levelsGained = Math.max(0, level - state.level);
  return {
    level: Math.max(level, state.level),
    xp,
    statPoints: state.statPoints + levelsGained * STAT_POINTS_PER_LEVEL,
    levelsGained,
  };
}

export type Allocation = Partial<Record<StatPointKey, number>>;
type StatField = keyof ReturnType<typeof startingStats>;

/**
 * Turns "put 2 points into Health, 3 into Strength" into stat increases.
 * Rejects anything odd: unknown stats, negatives, fractions, too many points.
 */
export function applyStatPoints(
  available: number,
  allocation: unknown,
):
  | { ok: true; spent: number; increments: Partial<Record<StatField, number>> }
  | { ok: false; reason: string } {
  if (typeof allocation !== "object" || allocation === null || Array.isArray(allocation)) {
    return { ok: false, reason: "Bad request." };
  }
  let spent = 0;
  const increments: Partial<Record<StatField, number>> = {};

  for (const [key, value] of Object.entries(allocation)) {
    if (!Object.hasOwn(STAT_POINT_EFFECTS, key)) {
      return { ok: false, reason: `Unknown stat: ${key}` };
    }
    if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 1000) {
      return { ok: false, reason: "Points must be whole numbers." };
    }
    const points = value as number;
    spent += points;
    const gives = STAT_POINT_EFFECTS[key as StatPointKey].gives as Partial<
      Record<StatField, number>
    >;
    for (const [field, amount] of Object.entries(gives)) {
      const f = field as StatField;
      increments[f] = (increments[f] ?? 0) + amount * points;
    }
  }

  if (spent === 0) return { ok: false, reason: "Choose at least one point." };
  if (spent > available) return { ok: false, reason: "Not enough stat points." };
  return { ok: true, spent, increments };
}
