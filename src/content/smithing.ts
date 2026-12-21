import { ITEMS, type ItemKey } from "./items";
// Smithing at the Weaponsmith's Forge: our own names and numbers.
// Metals (ores) melt into one piece; its power is the sum of the metals'
// power. Blades take attack metals, armor and shields take defense metals.

/** Every ore (attack and defense metals): one of each smelts an Adamant Ingot. */
export const ALL_ORES = (Object.keys(ITEMS) as ItemKey[]).filter((k) => {
  const m = (ITEMS[k] as { metal?: { kind: string } }).metal;
  return m && m.kind !== "any";
});

export const SMITHING = {
  startSkill: 10,
  /** As in the old game: Smithing has no real top; Tailoring and Carpentry stop at 2000. One top for all three. */
  maxSkill: 2000,
  /** At most this many pieces of ore in one piece of gear. */
  maxMetals: 40,
  /** Smelting one Adamant Ingot: one of every ore and this much Smithing. */
  adamantSkill: 60,
  /** Success chance (%) = skill × chanceFactor / number of metals (rounded up), within these limits. As in the old game: skill / metals. */
  chanceFactor: 1,
  /** Skill-up chance (%) after a success = skillUpPerPiece × pieces / skill, at most 100. As in the old game: 100 / (skill / (pieces × 5)). */
  skillUpPerPiece: 500,
  chanceMin: 10,
  chanceMax: 90,
  /** Experience for each new skill point: new skill × this. */
  xpPerSkillPoint: 100,
  /** Item level = ceil(power / this): weapons, armour, shields, hats, gloves, cloaks, boots. You can wear it from that level. */
  powerPerLevel: 10,
  /** Durability = base + power × perPower. */
  durabilityBase: 30,
  durabilityPerPower: 10,
  /** Repair: each metal power point restores this much durability. */
  repairPerPower: 10,
};

export type GearKind = "weapon" | "armor" | "shield" | "hat" | "gloves" | "cloak" | "boots" | "bow" | "staff";
export type Craft = "smithing" | "tailoring" | "carpentry";
/** What a piece is made of: attack or defense metals, pelts, or wood. */
export type Material = "attack" | "defense" | "hide" | "wood";
export type GearStat = "attack" | "defense" | "agility";

/** Where each craft is done (a building key) and what the workshop is called. */
export const CRAFTS: Record<Craft, { building: "smithy" | "tailor" | "carpenter"; skillName: string; verb: string; failed: string }> = {
  smithing: { building: "smithy", skillName: "Smithing", verb: "Forge", failed: "The metal cracks and crumbles. The ore is lost." },
  tailoring: { building: "tailor", skillName: "Tailoring", verb: "Sew", failed: "The leather tears apart. The pelts are wasted." },
  carpentry: { building: "carpenter", skillName: "Carpentry", verb: "Carve", failed: "The wood splits along the grain. It is only good for firewood now." },
};

export const MATERIAL_NAME: Record<Material, string> = {
  attack: "attack metals",
  defense: "defense metals",
  hide: "pelts and hides",
  wood: "wood",
};

/** What each kind is made of, which stat it adds and which slot it takes; names grow with power. */
export const GEAR: Record<
  GearKind,
  {
    label: string;
    craft: Craft;
    metal: Material;
    stat: GearStat;
    /** Pieces with the same slot cannot be worn together (a bow or a staff is a weapon). */
    slot: GearKind;
    /** Power from the summed power of the materials. */
    power: "sum" | "pelts" | "staff";
    /** Bows shoot one arrow per round and add nothing without arrows. */
    needsArrows?: boolean;
    names: { from: number; name: string }[];
  }
> = {
  weapon: {
    label: "Weapon",
    craft: "smithing",
    metal: "attack",
    stat: "attack",
    slot: "weapon",
    power: "sum",
    names: [
      { from: 0, name: "Knife" },
      { from: 5, name: "Short Sword" },
      { from: 10, name: "Sword" },
      { from: 20, name: "Broadsword" },
      { from: 40, name: "War Blade" },
      { from: 80, name: "Heartsteel Blade" },
    ],
  },
  armor: {
    label: "Armor",
    craft: "smithing",
    metal: "defense",
    stat: "defense",
    slot: "armor",
    power: "sum",
    names: [
      { from: 0, name: "Studded Vest" },
      { from: 5, name: "Scale Shirt" },
      { from: 10, name: "Chain Shirt" },
      { from: 20, name: "Plate Coat" },
      { from: 40, name: "Full Plate" },
      { from: 80, name: "Bastion Plate" },
    ],
  },
  shield: {
    label: "Shield",
    craft: "smithing",
    metal: "defense",
    stat: "defense",
    slot: "shield",
    power: "sum",
    names: [
      { from: 0, name: "Buckler" },
      { from: 5, name: "Round Shield" },
      { from: 10, name: "Heater Shield" },
      { from: 20, name: "Kite Shield" },
      { from: 40, name: "Tower Shield" },
      { from: 80, name: "Wall of Hearthmere" },
    ],
  },
  hat: {
    label: "Hat",
    craft: "tailoring",
    metal: "hide",
    stat: "defense",
    slot: "hat",
    power: "pelts",
    names: [
      { from: 0, name: "Fur Cap" },
      { from: 10, name: "Leather Hood" },
      { from: 25, name: "Hunter's Hat" },
      { from: 50, name: "Wolfhead Helm" },
      { from: 100, name: "Drakeskin Crown" },
    ],
  },
  gloves: {
    label: "Gloves",
    craft: "tailoring",
    metal: "hide",
    stat: "attack",
    slot: "gloves",
    power: "pelts",
    names: [
      { from: 0, name: "Mittens" },
      { from: 10, name: "Leather Gloves" },
      { from: 25, name: "Grip Gloves" },
      { from: 50, name: "Clawed Gauntlets" },
      { from: 100, name: "Drakeskin Gauntlets" },
    ],
  },
  cloak: {
    label: "Cloak",
    craft: "tailoring",
    metal: "hide",
    stat: "defense",
    slot: "cloak",
    power: "pelts",
    names: [
      { from: 0, name: "Rag Cloak" },
      { from: 10, name: "Fur Cloak" },
      { from: 25, name: "Ranger's Cloak" },
      { from: 50, name: "Bearskin Mantle" },
      { from: 100, name: "Drakeskin Mantle" },
    ],
  },
  boots: {
    label: "Boots",
    craft: "tailoring",
    metal: "hide",
    stat: "agility",
    slot: "boots",
    power: "pelts",
    names: [
      { from: 0, name: "Foot Wraps" },
      { from: 10, name: "Soft Boots" },
      { from: 25, name: "Travel Boots" },
      { from: 50, name: "Swift Boots" },
      { from: 100, name: "Windwalker Boots" },
    ],
  },
  bow: {
    label: "Bow",
    craft: "carpentry",
    metal: "wood",
    stat: "attack",
    slot: "weapon",
    power: "sum",
    needsArrows: true,
    names: [
      { from: 0, name: "Toy Bow" },
      { from: 10, name: "Short Bow" },
      { from: 30, name: "Bent Bow" },
      { from: 60, name: "Long Bow" },
      { from: 100, name: "Sturdy Bow" },
      { from: 150, name: "Composite Bow" },
      { from: 200, name: "Master's Bow" },
      { from: 300, name: "Ranger's Bow" },
    ],
  },
  staff: {
    label: "Staff",
    craft: "carpentry",
    metal: "wood",
    stat: "attack",
    slot: "weapon",
    power: "staff",
    names: [
      { from: 0, name: "Walking Stick" },
      { from: 10, name: "Oak Staff" },
      { from: 30, name: "Quarterstaff" },
      { from: 60, name: "Rune Staff" },
      { from: 120, name: "Elder Staff" },
    ],
  },
};

export const GEAR_KINDS = Object.keys(GEAR) as GearKind[];

/** Upgrading a piece with more of its material, and tempering it with nut oil. */
export const IMPROVE = {
  maxGrades: 9,
  /** Crafts upgraded the old way (add any material, up to maxGrades): bows and staves. Forged and sewn gear grows instead. */
  upgradeCrafts: ["carpentry"] as Craft[],
  /** Forged and sewn gear: each upgrade takes any materials of its kind and adds the power they would give a new piece, at most growGrades times; the level follows the power. */
  growGrades: 5,
  /** The first upgrade has the making chance; each next keeps this share of the one before (−35%). */
  growChanceKeep: 0.65,
  /** Highest power: weapons, armour, shields, bows, staves. */
  powerCap: 2000,
  /** Upgrade chance = skill × chanceFactor / pieces, within [min, max], like making a piece (as in the old game). */
  chanceMin: 10,
  chanceMax: 90,
  maxTempers: 3,
  /** Oil strength = √(sum of nut power). Every piece gains the oil strength. */
  temperGain: 1,
  /** Temper chance = craft skill × Alchemy × temperFactor / (power × oil), within [min, max]. As in the old game: (smith × alchemist) / power / oil. */
  temperFactor: 1,
  maxNuts: 20,
};

/** Poisoning weapons and gloves at the Alchemist's Lab with poisonous herbs and fish. */
export const POISONING = {
  kinds: ["weapon", "bow", "staff", "gloves"] as GearKind[],
  /** Chance = Alchemy × chanceFactor / poison strength, within [min, max]. */
  chanceFactor: 20,
  chanceMin: 10,
  chanceMax: 90,
  maxStrength: 500,
  maxHerbs: 20,
  /** The piece's level grows by strength / levelDivisor. */
  levelDivisor: 10,
  /** Each landed blow burns the foe for strength / damageDivisor (rounded up), ignoring defense. */
  damageDivisor: 5,
};

export const CRAFTING = {
  /** Hats, gloves, cloaks, boots: power = sum of pelts / peltDivisor, rounded down (10 Champion's Hides of 120 → 120; 40 at most → 480). */
  peltDivisor: 10,
  /** Bows and staves: level = power / carvedPowerPerLevel, rounded up. */
  carvedPowerPerLevel: 5,
  /** Staves: power = staffShare × sum of wood (staves need no arrows). */
  staffShare: 0.6,
  /** Arrows: one batch gives as many arrows as the summed wood power. */
  maxArrowsWood: 20,
};
