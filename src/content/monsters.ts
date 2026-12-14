// Our own monsters and combat tuning. Change balance here, not in the logic.

import type { ItemKey } from "./items";

export type MonsterDef = {
  name: string;
  level: number;
  hp: number;
  strength: number; // lower end of its attack
  attack: number; // upper end of its attack
  agility: number; // lower end of its defense, helps it dodge
  defense: number; // upper end of its defense
  xp: number; // about half its health outside the walls; 0 for city animals
  gold: [number, number]; // min and max gold it drops
  drops?: { item: ItemKey; chance: number }[]; // chance in percent, rolled separately
  /** Only this share (%) of blows and spells gets through its hide; poison always does. */
  hide?: number;
  description: string;
};

/** Far monsters grow stronger: +3% of every stat for each level above 20. */
export const MONSTER_MIGHT = { fromLevel: 20, perLevel: 0.03 };

export const MONSTERS = {
  // Animals in the streets of the capital. You strike first. They give no
  // experience, only things: pelts for tailoring, sometimes a rune stone.
  cellar_rat: {
    name: "Cellar Rat", level: 1, hp: 14, strength: 3, attack: 6, agility: 4, defense: 3, xp: 0, gold: [0, 1],
    drops: [{ item: "rat_pelt", chance: 40 }, { item: "rune_stone", chance: 2 }],
    description: "Fat, bold and always hungry.",
  },
  alley_cat: {
    name: "Alley Cat", level: 1, hp: 22, strength: 5, attack: 8, agility: 9, defense: 4, xp: 0, gold: [0, 2],
    drops: [{ item: "cat_pelt", chance: 35 }, { item: "copper_trinket", chance: 3 }],
    description: "Quick paws and a nasty temper.",
  },
  stray_hound: {
    name: "Stray Hound", level: 2, hp: 40, strength: 8, attack: 12, agility: 7, defense: 7, xp: 0, gold: [1, 3],
    drops: [{ item: "hound_hide", chance: 30 }, { item: "rune_stone", chance: 4 }],
    description: "A thin dog that bites first.",
  },

  // Near the capital (up to 8 steps).
  field_vole: { name: "Field Vole", level: 1, hp: 16, strength: 3, attack: 6, agility: 6, defense: 3, xp: 8, gold: [0, 2], description: "Small, but its teeth are sharp." },
  moss_slug: { name: "Moss Slug", level: 1, hp: 26, strength: 4, attack: 7, agility: 2, defense: 6, xp: 13, gold: [0, 2], description: "Slow and slimy. Hard to hurt." },
  burrow_rat: { name: "Burrow Rat", level: 2, hp: 30, strength: 6, attack: 10, agility: 6, defense: 5, xp: 15, gold: [1, 3], description: "Lives in holes under the old road." },

  // Further out (9–14 steps).
  thorn_spider: { name: "Thorn Spider", level: 3, hp: 45, strength: 9, attack: 15, agility: 10, defense: 8, xp: 23, gold: [1, 4], description: "Hides in bushes. Legs like needles." },
  grey_wolf: { name: "Grey Wolf", level: 4, hp: 65, strength: 12, attack: 18, agility: 11, defense: 10, xp: 33, gold: [2, 5], description: "Hunts alone at the forest edge.", drops: [{ item: "wolf_pelt", chance: 30 }] },

  // The edge of the open lands (15–20 steps).
  tusked_boar: { name: "Tusked Boar", level: 5, hp: 90, strength: 16, attack: 24, agility: 8, defense: 16, xp: 45, gold: [3, 7], description: "Charges anything that moves.", drops: [{ item: "boar_hide", chance: 30 }] },
  road_bandit: { name: "Road Bandit", level: 6, hp: 110, strength: 18, attack: 28, agility: 14, defense: 16, xp: 55, gold: [5, 12], description: "Wants your gold. All of it." },

  // The wider Heartlands, stronger the further you go from the capital.
  marsh_lurker: wild("Marsh Lurker", 7, "Waits under the reeds for careless feet."),
  hill_goblin: wild("Hill Goblin", 8, "Small, loud and never alone for long.", [{ item: "bronze_bracelet", chance: 4 }]),
  dire_wolf: wild("Dire Wolf", 9, "The grey wolf's bigger, hungrier cousin.", [{ item: "wolf_pelt", chance: 30 }]),
  bog_troll: wild("Bog Troll", 10, "Smells worse than it hits. It hits hard.", [{ item: "troll_hide", chance: 30 }]),
  shadow_lynx: wild("Shadow Lynx", 11, "You see its eyes a moment too late.", [{ item: "lynx_pelt", chance: 30 }]),
  orc_raider: wild("Orc Raider", 12, "Burns farms and sells what is left.", [{ item: "silver_ring", chance: 4 }]),
  stone_golem: wild("Stone Golem", 13, "Slow, heavy and very hard to scratch."),
  wyvern_hatchling: wild("Wyvern Hatchling", 14, "Young, angry and already breathing smoke.", [{ item: "wyvern_hide", chance: 30 }]),
  grave_ghoul: wild("Grave Ghoul", 15, "Digs in old barrows for things best left there.", [{ item: "bone_amulet", chance: 4 }]),
  cave_bear: wild("Cave Bear", 16, "Does not like visitors.", [{ item: "bear_pelt", chance: 30 }]),
  ogre_brute: wild("Ogre Brute", 18, "Carries a tree trunk as a club.", [{ item: "hunters_bracelet", chance: 4 }]),
  frost_wraith: wild("Frost Wraith", 20, "Cold mist with a voice.", [{ item: "amulet_of_the_wise", chance: 4 }]),
  minotaur: wild("Minotaur", 22, "Guards ruins nobody remembers building.", [{ item: "fencers_ring", chance: 4 }]),
  basilisk: wild("Basilisk", 24, "Do not look it in the eye."),
  fire_drake: wild("Fire Drake", 27, "A dragon in all but size.", [{ item: "drake_scale", chance: 30 }]),
  troll_warlord: wild("Troll Warlord", 30, "Leads the hill clans by being the biggest.", [{ item: "troll_hide", chance: 30 }, { item: "guards_ring", chance: 4 }]),
  sand_wyrm: wild("Sand Wyrm", 32, "The ground shakes, then opens.", [{ item: "bracelet_of_might", chance: 4 }]),
  chimera: wild("Chimera", 35, "Three heads, three tempers.", [{ item: "chimera_hide", chance: 30 }]),
  elder_treant: wild("Elder Treant", 37, "The forest itself, very old and very cross.", [{ item: "ring_of_life", chance: 4 }]),
  bone_colossus: wild("Bone Colossus", 40, "Built from a thousand fallen heroes.", [{ item: "guardian_amulet", chance: 4 }]),
  // More beasts for every part of the map.
  mud_toad: wild("Mud Toad", 2, "Fat, slimy and surprisingly bold."),
  crow_swarm: wild("Crow Swarm", 4, "A black cloud of beaks and noise."),
  wild_dog: wild("Wild Dog", 6, "Ran away from a farm long ago and forgot its manners.", [{ item: "hound_hide", chance: 30 }]),
  will_o_wisp: wild("Will-o'-Wisp", 13, "A friendly light that leads you somewhere unfriendly."),
  harpy: wild("Harpy", 17, "Half bird, half scream."),
  werewolf: wild("Werewolf", 21, "A traveller by day. Not by night.", [{ item: "wolf_pelt", chance: 40 }]),
  ice_troll: wild("Ice Troll", 26, "Its skin is frozen harder than iron.", [{ item: "troll_hide", chance: 35 }]),
  wyvern: wild("Wyvern", 29, "The hatchling, all grown up.", [{ item: "wyvern_hide", chance: 35 }]),
  lich_acolyte: wild("Lich Acolyte", 33, "Studies death and wants a fresh subject.", [{ item: "coral_bracelet_of_the_owl", chance: 5 }]),
  storm_giant: wild("Storm Giant", 38, "Its footsteps sound like thunder.", [{ item: "bracelet_of_might", chance: 5 }]),

  // The far edges of the map: level 42–50.
  manticore: wild("Manticore", 42, "A lion's body, a scorpion's tail, a man's grin.", [{ item: "chimera_hide", chance: 35 }]),
  dread_knight: wild("Dread Knight", 44, "Its armour is empty, yet it still fights.", [{ item: "guards_ring", chance: 6 }]),
  ancient_wyrm: wild("Ancient Wyrm", 46, "Slept for a thousand years. You woke it.", [{ item: "drake_scale", chance: 40 }]),
  abyss_walker: wild("Abyss Walker", 48, "Steps out of shadows that should not be that deep.", [{ item: "guardian_amulet", chance: 6 }]),
  /** The arena boss: one shared life for everyone (see content/arena.ts). */
  horned_champion: { ...wild("Horned Champion", 40, "Bronze horns, a tower shield and a laugh like thunder."), hp: 15_000, xp: 0, gold: [0, 0] },
  ashen_dragon: wild("Ashen Dragon", 50, "Grey as cold ashes, hot as a forge.", [{ item: "drake_scale", chance: 50 }, { item: "ring_of_life", chance: 6 }]),
  hollow_king: wild("Hollow King", 50, "A crown on an empty skull. It still remembers ruling.", [{ item: "guardian_amulet", chance: 8 }]),
  // Castle sieges: archers on the walls shoot back at whoever batters the gate or the citadel.
  castle_gate: { ...wild("Castle Gate", 30, "Oak beams bound with iron. Archers watch from the wall above."), xp: 0, gold: [0, 0] },
  castle_citadel: { ...wild("Citadel", 40, "The last stronghold. Its defenders throw stones and boiling pitch."), xp: 0, gold: [0, 0] },
  // Castle guards, hired by the clan that holds a castle (one kind per castle level).
  castle_guard_1: { ...wild("Castle Guard", 25, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_2: { ...wild("Castle Guard", 30, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_3: { ...wild("Castle Guard", 35, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_4: { ...wild("Castle Guard", 40, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_5: { ...wild("Castle Guard", 45, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_6: { ...wild("Castle Guard", 50, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_7: { ...wild("Castle Guard", 55, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  castle_guard_8: { ...wild("Castle Guard", 60, "A hired sword in the castle colours. Paid to stand at the gate and not to step aside."), xp: 0, gold: [0, 0] },
  // Rare companions of the far lands: hard to tame, they stay a whole day (see content/taming.ts).
  griffin: wild("Griffin", 36, "An eagle's head and wings on a lion's body. Proud, and loyal to one rider."),
  unicorn: wild("Unicorn", 42, "White as moonlight. It lets only the patient come near."),
  emerald_dragon: wild("Emerald Dragon", 48, "Young, green-scaled and clever. It chooses its rider, not the other way round.", [{ item: "drake_scale", chance: 50 }]),
  // The mastery trial: fought without any gear at a mastery trainer (never met in the wild).
  trial_warden: {
    ...wild("Warden of the Trial", 50, "Blows barely scratch its stone hide; only poison eats through. Only the worthy learn the last secrets."),
    hp: 1300,
    xp: 650,
    hide: 5,
  },
} as const satisfies Record<string, MonsterDef>;

/** A wild monster of the far lands: stats grow with its level. */
function wild(name: string, level: number, description: string, drops?: MonsterDef["drops"]): MonsterDef {
  const might = 1 + Math.max(0, level - MONSTER_MIGHT.fromLevel) * MONSTER_MIGHT.perLevel;
  const hp = Math.round(18 * level * might);
  return {
    name,
    level,
    hp,
    strength: Math.round(3 * level * might),
    attack: Math.round(4.6 * level * might),
    agility: Math.round(2.3 * level * might),
    defense: Math.round(2.7 * level * might),
    xp: Math.round(hp / 2),
    gold: [level, 2 * level + 2],
    description,
    drops,
  };
}

export type MonsterKey = keyof typeof MONSTERS;

/** Animals standing in the city streets (each street tile has 1–2 of them). */
export const CITY_MONSTERS: MonsterKey[] = ["cellar_rat", "alley_cat", "stray_hound"];

/** Who attacks you outside the walls, by distance from the capital. */
export const WILD_ZONES: { upTo: number; monsters: MonsterKey[] }[] = [
  { upTo: 8, monsters: ["field_vole", "moss_slug", "burrow_rat", "mud_toad"] },
  { upTo: 14, monsters: ["burrow_rat", "thorn_spider", "grey_wolf", "crow_swarm"] },
  { upTo: 20, monsters: ["grey_wolf", "tusked_boar", "road_bandit", "wild_dog"] },
  { upTo: 35, monsters: ["road_bandit", "marsh_lurker", "hill_goblin", "dire_wolf", "wild_dog"] },
  { upTo: 60, monsters: ["dire_wolf", "bog_troll", "shadow_lynx", "orc_raider", "stone_golem"] },
  { upTo: 100, monsters: ["stone_golem", "will_o_wisp", "wyvern_hatchling", "grave_ghoul", "cave_bear", "harpy", "ogre_brute"] },
  { upTo: 150, monsters: ["ogre_brute", "frost_wraith", "werewolf", "minotaur", "basilisk", "ice_troll"] },
  { upTo: 200, monsters: ["basilisk", "ice_troll", "fire_drake", "wyvern", "troll_warlord", "sand_wyrm", "lich_acolyte"] },
  { upTo: 250, monsters: ["sand_wyrm", "chimera", "elder_treant", "storm_giant", "bone_colossus", "manticore"] },
  { upTo: 300, monsters: ["manticore", "dread_knight", "ancient_wyrm", "abyss_walker", "ashen_dragon", "hollow_king"] },
];

export const COMBAT = {
  /** Chance (%) that a monster jumps at you on a step outside the walls. */
  /** No longer used for heroes: the Hunting skill decides (see HUNTING). */
  encounterChance: 28,
  /** Stepping back onto the tile you just left: the encounter chance is multiplied by this (%). */
  backtrackChance: 20,
  /** Chance to miss: base + (defender agility − attacker agility) / 2, within limits. */
  missBase: 8,
  missMin: 3,
  missMax: 40,
  /** Critical hit: base + (attacker strength − defender strength) / 4, within limits. */
  critBase: 5,
  critMax: 25,
  critMultiplier: 1.5,
  /** Running away: base + (your agility − its agility) × 2, within limits. */
  fleeBase: 50,
  fleeMin: 20,
  /** One monster blow takes at most this share (%) of your maximum health, so you always get a chance to run. */
  maxBlowShare: 60,
  /** A bow with arrows: extra critical-hit chance (%). */
  bowCrit: 10,
  fleeMax: 90,
  /** A killed city animal comes back to its street after this many seconds. */
  cityRespawnSeconds: 180,
  /** While someone fights an animal it is off the street, at most this long. */
  cityBusySeconds: 900,
  /** Health comes back by itself: 1 point every N seconds. */
  hpRegenSeconds: 18,
  /** After death you wake up in the Town Square with this share of health. */
  reviveHealthShare: 0.25,
};

/** Hunting: a skill like the others. Chance (%) that a monster jumps at you on a step = factor × √skill. */
/** Ripper skill: loot drops more often. Each new point is harder: chance (%) after a wild kill = upPerSkill / skill. */
export const RIPPER = { startSkill: 10, maxSkill: 300, upPerSkill: 3 }; // skill-up chance: upPerSkill / skill %

/** Chance (%) that Ripper grows after a wild kill. */
export const ripperUpChance = (skill: number) => (skill >= RIPPER.maxSkill ? 0 : Math.round((RIPPER.upPerSkill / Math.max(1, skill)) * 100) / 100);

export const HUNTING = {
  startSkill: 10,
  maxSkill: 500,
  /** Encounter chance (%) = factor × √skill, rounded down: 6% at 10, 20% at 100, 44% at 500. */
  factor: 2,
};

/** Encounter chance (%) for a Hunting skill. */
export const encounterChance = (hunting: number) => Math.floor(HUNTING.factor * Math.sqrt(Math.max(0, hunting)));
