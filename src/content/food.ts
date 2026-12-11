// Eating herbs and nuts straight from the bag: each gives its own base power,
// without the Alchemist. Poisonous herbs hurt for their strength.

import { ITEMS, type ItemDef, type ItemKey } from "./items";

export type Food = { life: number; mana: number; stamina: number; attack: number; defense: number; poison: number };

/** What eating one of these does, or null if it is not food. Nuts feed you for their oil strength. */
export function foodOf(key: string): Food | null {
  if (!Object.hasOwn(ITEMS, key)) return null;
  const d = ITEMS[key as ItemKey] as ItemDef;
  const f: Food = { life: 0, mana: 0, stamina: 0, attack: 0, defense: 0, poison: 0 };
  if (d.herb) {
    if (d.herb.kind === "poison") f.poison = Math.abs(d.herb.power);
    else f[d.herb.kind] = d.herb.power;
    return f;
  }
  if (d.nut) {
    f.life = d.nut;
    return f;
  }
  return null;
}

/** "+20 health" style words for the bag. */
export function foodText(f: Food) {
  const parts: string[] = [];
  if (f.life) parts.push(`+${f.life} health`);
  if (f.mana) parts.push(`+${f.mana} mana`);
  if (f.stamina) parts.push(`+${f.stamina} stamina`);
  if (f.attack) parts.push(`+${f.attack} attack for the next fight`);
  if (f.defense) parts.push(`+${f.defense} defense for the next fight`);
  if (f.poison) parts.push(`−${f.poison} health (poison)`);
  return parts.join(", ");
}

/** At most this many eaten at once. */
export const EAT_MAX = 100;
