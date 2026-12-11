// Gear sets: weapon (or bow / staff), armour and shield signed with the same
// word. Two pieces give half the bonus, all three the full bonus. Class sets
// only work for heroes of that class line.

import type { ClassKey } from "./classes";
import type { Bonus } from "./jewels";

export type GearSet = { bonus: Bonus; magic?: number; cls?: ClassKey; description: string };

export const SET_PIECES = 3;

export const SETS: Record<string, GearSet> = {
  HEART: { bonus: { life: 100 }, description: "Three warm hearts beat as one." },
  SWIFT: { bonus: { agility: 80 }, description: "You barely touch the ground." },
  STARLIGHT: { bonus: { mana: 150 }, magic: 5, description: "Silver light gathers around you." },
  "IRON WILL": { bonus: { life: 120, defense: 60 }, description: "Nothing moves you." },
  "OLD KING": { bonus: { strength: 100, life: 100 }, description: "The old oath is whole again." },
  "DRAGON HEART": { bonus: { life: 200, attack: 100 }, description: "The dragon wakes in your chest." },
  SPELLBOUND: { bonus: { mana: 200 }, magic: 20, cls: "spellweaver", description: "Words of power answer faster." },
  OATHSWORN: { bonus: { attack: 120, strength: 60 }, cls: "sworn_blade", description: "Your oath guides every blow." },
  DAWNGUARD: { bonus: { defense: 150, life: 100 }, cls: "lightwarden", description: "The first light shields you." },
  GRAVEBOUND: { bonus: { mana: 150, life: 80 }, magic: 15, cls: "gravecaller", description: "The dead lend you their cold strength." },
  WILDFIRE: { bonus: { attack: 150, agility: 40 }, cls: "wildborn", description: "Fury burns through your veins." },
  GREENWOOD: { bonus: { defense: 120, agility: 60 }, magic: 10, cls: "grovekeeper", description: "The forest stands with you." },
};
