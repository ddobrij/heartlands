import "server-only";
import type { Tx } from "./inventory";
import { gearBonus } from "./smithing";

/**
 * Life and mana from worn gems and artifacts live inside maxHp / maxMana.
 * Call after anything is put on, taken off or gets a gem: it moves the
 * difference in and keeps health and mana within the new maximum.
 */
export async function syncLife(tx: Tx, characterId: string) {
  const c = await tx.character.findUnique({ where: { id: characterId }, include: { gear: true } });
  if (!c) return;
  const b = gearBonus(c.gear, 1, c);
  const dLife = b.life - c.lifeBonus;
  const dMana = b.mana - c.manaBonus;
  const dStamina = b.stamina - c.staminaBonus;
  if (dLife === 0 && dMana === 0 && dStamina === 0) return;
  const maxHp = Math.max(1, c.maxHp + dLife);
  const maxMana = Math.max(0, c.maxMana + dMana);
  const maxStamina = Math.max(1, c.maxStamina + dStamina);
  await tx.character.update({
    where: { id: characterId },
    data: {
      maxHp,
      hp: Math.min(c.hp, maxHp),
      maxMana,
      mana: Math.min(c.mana, maxMana),
      maxStamina,
      stamina: Math.min(c.stamina, maxStamina),
      lifeBonus: b.life,
      manaBonus: b.mana,
      staminaBonus: b.stamina,
      version: { increment: 1 },
    },
  });
}

/** Gear is improved (upgraded, tempered, poisoned, gemmed, signed) only off the body. */
export const WORN_TEXT = "Take it off first: worn gear cannot be improved.";
