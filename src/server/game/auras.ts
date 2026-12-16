import { SPELLS, isSpellKey, type AuraEffect, type SpellDef } from "@/content/spells";
import type { Helper } from "./combat";

/** The aura working on this hero right now, if any. */
export function auraNow(c: { aura: string | null; auraUntil: Date | null }, now = new Date()): AuraEffect | null {
  if (!c.aura || !c.auraUntil || c.auraUntil <= now || !isSpellKey(c.aura)) return null;
  return (SPELLS[c.aura] as SpellDef).aura ?? null;
}

/** Personal auras that never fade, by hero name (lowercase). */
export const PERSONAL_AURAS: Record<string, { name: string; aura: AuraEffect }> = {
  imhustlemaleikum: { name: "imhustle", aura: { xp: 175 } },
};

/** This hero's personal aura, if any. */
export function personalAura(c: { nameKey: string }) {
  return PERSONAL_AURAS[c.nameKey] ?? null;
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
