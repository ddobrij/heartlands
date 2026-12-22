import { SPELLS, isSpellKey, type AuraEffect, type SpellDef } from "@/content/spells";
import type { Helper } from "./combat";

/** The owner's test: this one cast of War School gives +230% until it fades. The exact moment it fades marks the cast; does nothing afterwards. */
const TEST_CAST = { aura: "war_school", until: Date.parse("2026-12-22T22:24:45.395Z"), effect: { xp: 230 } satisfies AuraEffect };

/** The aura working on this hero right now, if any. */
export function auraNow(c: { aura: string | null; auraUntil: Date | null }, now = new Date()): AuraEffect | null {
  if (!c.aura || !c.auraUntil || c.auraUntil <= now || !isSpellKey(c.aura)) return null;
  if (c.aura === TEST_CAST.aura && c.auraUntil.getTime() === TEST_CAST.until) return TEST_CAST.effect;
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
