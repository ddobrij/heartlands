// Runes and signatures: pure rules.

import type { ItemKey } from "@/content/items";
import { ENHANCED_TEXT, emptyBonus } from "./jewels";
import { SPECIAL } from "@/content/jewels";
import { LETTERS, RUNECRAFT, RUNES, SIGNATURES, runeKey, type Letter, type Signature } from "@/content/runes";

export const isLetter = (x: unknown): x is Letter => typeof x === "string" && (LETTERS as string[]).includes(x);

export function carveChance(skill: number, letter: Letter) {
  const c = RUNECRAFT.carveBase + skill * RUNECRAFT.carvePerSkill - RUNES[letter].level * RUNECRAFT.carvePerLevel;
  return Math.max(RUNECRAFT.carveMin, Math.min(RUNECRAFT.carveMax, c));
}

/** Enchanting grows after a signature: 100 / (skill / runes) %, at most 100 (as in the old game). */
export function signSkillUpChance(enchanting: number, word: string) {
  return enchanting >= RUNECRAFT.enchantingMax ? 0 : Math.min(100, (100 * word.length) / Math.max(1, enchanting));
}

/** Enchanting grows after a gem is set: 100 / (skill / gem level) %, at most 100 (as in the old game: 1 / (skill / level)). */
export function setSkillUpChance(enchanting: number, gemLevel: number) {
  return enchanting >= RUNECRAFT.enchantingMax ? 0 : Math.min(100, (100 * gemLevel) / Math.max(1, enchanting));
}

export const signatureOf = (word: string | null | undefined): Signature | null => SIGNATURES.find((s) => s.word === word) ?? null;

/** Does this signature work for this hero? Class words only for their class line or mastery. Anyone may sign them. */
export const sigFor = (sig: Signature | null, hero: { heroClass?: string | null; mastery?: string | null }) =>
  !!sig && (!sig.cls || sig.cls === hero.heroClass || sig.cls === hero.mastery);

/** Runes needed to spell a word: { rune_o: 1, rune_a: 1, rune_k: 1 }. */
export function runesFor(word: string) {
  const need: Partial<Record<ItemKey, number>> = {};
  for (const ch of word) {
    const k = runeKey(ch as Letter) as ItemKey;
    need[k] = (need[k] ?? 0) + 1;
  }
  return need;
}

export function signChance(enchanting: number, word: string) {
  return Math.min(RUNECRAFT.signMax, Math.ceil((enchanting * RUNECRAFT.signFactor) / word.length));
}

/** Levels the runes add to the piece. */
export const signLevel = (word: string) => (signatureOf(word)?.cls ? 0 : [...word].reduce((n, ch) => n + RUNES[ch as Letter].level, 0));

/** Everything a signature adds: the word's own bonus plus each rune's, and Absorption by the piece's level. */
export function signatureBonus(word: string | null | undefined, level = 0) {
  const total = emptyBonus();
  const sig = signatureOf(word);
  if (!sig) return total;
  for (const [k, n] of Object.entries(sig.bonus)) total[k as keyof typeof total] += n;
  if (sig.absorb) total.absorb += Math.round((sig.absorb * Math.min(SPECIAL.absorbLevel, Math.max(0, level))) / SPECIAL.absorbLevel);
  for (const ch of sig.word) for (const [k, n] of Object.entries(RUNES[ch as Letter].bonus)) total[k as keyof typeof total] += n;
  return total;
}

/** Why this piece cannot take this signature, or null. */
export function canSign(piece: { kind: string; gems: string[]; signature: string | null; tempered?: number; poison?: number }, sig: Signature): string | null {
  if (piece.signature || piece.gems.length) return ENHANCED_TEXT;
  if (piece.tempered) return "Tempered pieces cannot be signed.";
  if (piece.poison) return "Poisoned pieces cannot be signed.";
  if (!(sig.kinds as string[]).includes(piece.kind)) return `${titleWord(sig.word)} does not fit this kind of piece.`;
  return null;
}

/** "STONE WALL" → "Stone Wall". */
export const titleWord = (w: string) => w.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** The piece's power after the boost. */
export const boosted = (power: number, sig: Signature) => Math.round((power * (100 + sig.boost)) / 100);

/** The piece's power without its signature's boost. */
export function unsignedPower(piece: { power: number; signature?: string | null }) {
  const sig = signatureOf(piece.signature);
  return sig ? Math.round((piece.power * 100) / (100 + sig.boost)) : piece.power;
}
