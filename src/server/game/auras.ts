import { SPELLS, isSpellKey, type AuraEffect, type SpellDef } from "@/content/spells";
import type { Helper } from "./combat";

/** The owner's test: this one cast of War School gives +230% and poisons the two pieces named here (by gear id, while worn) until it fades.
 *  The exact moment it fades marks the cast; nothing is written to the gear, and it does nothing afterwards. */
const TEST_CAST = {
  aura: "war_school",
  until: Date.parse("2026-12-23T08:37:15.591Z"),
  effect: { xp: 230 } satisfies AuraEffect,
  poison: { cmxximywm004o08jurprutx7g: 500, cmxz2cwq3002b08kxv6zb7r7f: 500 } as Record<string, number>,
};

type AuraHolder = { aura?: string | null; auraUntil?: Date | null };
const isTestCast = (c: AuraHolder, now: Date) =>
  c.aura === TEST_CAST.aura && !!c.auraUntil && c.auraUntil > now && c.auraUntil.getTime() === TEST_CAST.until;

/** The hero's gear with the test cast's poison on it, while that cast lasts; otherwise the gear as it is. */
export function castPoison<G extends { id: string; equipped: boolean; poison: number }>(c: AuraHolder, gear: G[], now = new Date()): G[] {
  if (!isTestCast(c, now)) return gear;
  return gear.map((g) => (g.equipped && TEST_CAST.poison[g.id] ? { ...g, poison: Math.max(g.poison, TEST_CAST.poison[g.id]) } : g));
}

/** The aura working on this hero right now, if any. */
export function auraNow(c: { aura: string | null; auraUntil: Date | null }, now = new Date()): AuraEffect | null {
  if (!c.aura || !c.auraUntil || c.auraUntil <= now || !isSpellKey(c.aura)) return null;
  if (isTestCast(c, now)) return TEST_CAST.effect;
  return (SPELLS[c.aura] as SpellDef).aura ?? null;
}

/** Extra attack (%) from a form taken in this fight. */
export function formAttack(fight: { form: string | null } | null | undefined): number {
  if (!fight?.form || !isSpellKey(fight.form)) return 0;
  return (SPELLS[fight.form] as SpellDef).formAttack ?? 0;
}

/** The creature summoned in this fight, while it stays. */
export function summonOf(fight: { summon: string | null; summonTurns: number } | null | undefined): Helper | null {
  if (!fight?.summon || fight.summonTurns <= 0 || !isSpellKey(fight.summon)) return null;
  const s: SpellDef = SPELLS[fight.summon];
  return s.creature ? { name: s.creature, share: s.share ?? 0 } : null;
}
