// Game logic lives in src/server/game and runs ONLY on the server.
// The client sends intents ("attack", "move north"); the server decides results.

export const MAX_LEVEL = 500;
export const STAT_POINTS_PER_LEVEL = 5;
/** Every level needs this share (‰) of the classic amount: 1.5% less. */
export const XP_SHARE = 985;

/** XP needed to go from `level` to `level + 1`: about (level + 1)³, 1.5% less. */
export function xpToNextLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1) {
    throw new Error(`Invalid level: ${level}`);
  }
  if (level >= MAX_LEVEL) return 0;
  return totalXpForLevel(level + 1) - totalXpForLevel(level);
}

/** Total XP needed to reach `level` from level 1: (L(L+1)/2)², 1.5% less. */
export function totalXpForLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) {
    throw new Error(`Invalid level: ${level}`);
  }
  const n = level - 1;
  // Level L starts at (L(L+1)/2)²: level 10 at 3,025, level 11 at 4,356, level 14 at 11,025.
  return n === 0 ? 0 : Math.floor((((level * (level + 1)) / 2) ** 2 * XP_SHARE) / 1000);
}

/** Level a character has with `totalXp` experience. */
export function levelForXp(totalXp: number): number {
  if (!Number.isFinite(totalXp) || totalXp < 0) {
    throw new Error(`Invalid XP: ${totalXp}`);
  }
  let level = 1;
  while (level < MAX_LEVEL && totalXpForLevel(level + 1) <= totalXp) {
    level++;
  }
  return level;
}
