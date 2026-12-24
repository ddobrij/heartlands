import { SPELLS, isSpellKey, type AuraEffect, type SpellDef } from "@/content/spells";
import type { Helper } from "./combat";

/** The owner's test: the next five casts of War School by this hero, made with both pieces named here worn, give +230% experience
 *  and poison those pieces (while worn) until the cast fades. Nothing is written to the gear. Each such cast leaves a mark with the
 *  moment it fades among the hero's finished quests: the marks are the count, and tell a test cast from a plain one. */
const TEST_CAST = {
  hero: "cmxg7fft1000007jqbm9u66x6",
  aura: "war_school",
  casts: 5,
  mark: "test_war_school:",
  effect: { xp: 230 } satisfies AuraEffect,
  poison: { cmxximywm004o08jurprutx7g: 500, cmxz2cwq3002b08kxv6zb7r7f: 500 } as Record<string, number>,
};

type AuraHolder = { aura?: string | null; auraUntil?: Date | null; quests?: string[] };
const isTestCast = (c: AuraHolder, now: Date) =>
  c.aura === TEST_CAST.aura && !!c.auraUntil && c.auraUntil > now && !!c.quests?.includes(TEST_CAST.mark + c.auraUntil.getTime());

/** The mark to save with this cast if it is one of the owner's test casts, otherwise null. */
export function testCastMark(c: { id: string; quests: string[]; gear: { id: string; equipped: boolean }[] }, aura: string, until: Date): string | null {
  if (c.id !== TEST_CAST.hero || aura !== TEST_CAST.aura) return null;
  if (c.quests.filter((q) => q.startsWith(TEST_CAST.mark)).length >= TEST_CAST.casts) return null;
  if (!Object.keys(TEST_CAST.poison).every((id) => c.gear.some((g) => g.id === id && g.equipped))) return null;
  return TEST_CAST.mark + until.getTime();
}

/** The hero's gear with the test cast's poison on it, while that cast lasts; otherwise the gear as it is. */
export function castPoison<G extends { id: string; equipped: boolean; poison: number }>(c: AuraHolder, gear: G[], now = new Date()): G[] {
  if (!isTestCast(c, now)) return gear;
  return gear.map((g) => (g.equipped && TEST_CAST.poison[g.id] ? { ...g, poison: Math.max(g.poison, TEST_CAST.poison[g.id]) } : g));
}

/** The aura working on this hero right now, if any. */
export function auraNow(c: { aura: string | null; auraUntil: Date | null; quests?: string[] }, now = new Date()): AuraEffect | null {
  if (!c.aura || !c.auraUntil || c.auraUntil <= now || !isSpellKey(c.aura)) return null;
  if (isTestCast(c, now)) return TEST_CAST.effect;
  return (SPELLS[c.aura] as SpellDef).aura ?? null;
}

/** The creature summoned in this fight, while it stays. */
export function summonOf(fight: { summon: string | null; summonTurns: number } | null | undefined): Helper | null {
  if (!fight?.summon || fight.summonTurns <= 0 || !isSpellKey(fight.summon)) return null;
  const s: SpellDef = SPELLS[fight.summon];
  return s.creature ? { name: s.creature, share: s.share ?? 0 } : null;
}
