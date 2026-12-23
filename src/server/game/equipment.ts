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
      // Less room for health takes a form's extra health away; more room leaves it.
      hp: maxHp < c.maxHp ? Math.min(c.hp, maxHp) : c.hp,
      maxMana,
      mana: Math.min(c.mana, maxMana),
      maxStamina,
      stamina: Math.min(c.stamina, maxStamina),
      // What was really moved in: a minus (Demon's Soul) cannot push a maximum below its floor,
      // so taking the piece off later gives back only what it took.
      lifeBonus: c.lifeBonus + (maxHp - c.maxHp),
      manaBonus: c.manaBonus + (maxMana - c.maxMana),
      staminaBonus: c.staminaBonus + (maxStamina - c.maxStamina),
      version: { increment: 1 },
    },
  });
}

/** Gear is improved (upgraded, tempered, poisoned, gemmed, signed) only off the body. */
export const WORN_TEXT = "Take it off first: worn gear cannot be improved.";
