import { randomInt } from "node:crypto";

// All randomness (hits, crits, loot, crafting) goes through these helpers.
// They use the server's cryptographic RNG, so players cannot predict rolls.

/** Random integer from min to max, both inclusive. */
export function rollInt(min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new Error(`Invalid range: ${min}..${max}`);
  }
  return randomInt(min, max + 1);
}

/** True with the given chance in percent (0–100). */
export function rollChance(percent: number): boolean {
  if (percent <= 0) return false;
  if (percent >= 100) return true;
  return randomInt(0, 10_000) < Math.round(percent * 100);
}

/** The real dice for game rules (see Rng in combat.ts). */
export const serverRng = { int: rollInt, chance: rollChance };
