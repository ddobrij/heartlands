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
  /** A mastery trial foe: its blows go by your health (see TRIAL), it never sleeps and cannot be tamed. */
  trial?: boolean;
  description: string;
};

/** Far monsters grow stronger: +3% of every stat for each level above 20. */
export const MONSTER_MIGHT = { fromLevel: 20, perLevel: 0.03 };

/** The very edge of the map: from this many steps out only fiends live, `might` times stronger than other monsters of their level (experience and gold too). */
export const EDGE = { from: 280, might: 2.1 };

/** Builds of wild monsters: multipliers on health, attack, agility and defense. */
const SHAPES = {
  balanced: { hp: 1, attack: 1, agility: 1, defense: 1 },
  brute: { hp: 1.3, attack: 1.1, agility: 0.7, defense: 0.9 },
  tank: { hp: 1.2, attack: 0.85, agility: 0.8, defense: 1.35 },
  swift: { hp: 0.85, attack: 1, agility: 1.5, defense: 0.85 },
  striker: { hp: 0.9, attack: 1.25, agility: 1.1, defense: 0.8 },
};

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
    drops: [{ item: "cat_pelt", chance: 35 }],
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
  hill_goblin: wild("Hill Goblin", 8, "Small, loud and never alone for long."),
  dire_wolf: wild("Dire Wolf", 9, "The grey wolf's bigger, hungrier cousin.", [{ item: "wolf_pelt", chance: 30 }]),
  bog_troll: wild("Bog Troll", 10, "Smells worse than it hits. It hits hard.", [{ item: "troll_hide", chance: 30 }]),
  shadow_lynx: wild("Shadow Lynx", 11, "You see its eyes a moment too late.", [{ item: "lynx_pelt", chance: 30 }]),
  orc_raider: wild("Orc Raider", 12, "Burns farms and sells what is left."),
  stone_golem: wild("Stone Golem", 13, "Slow, heavy and very hard to scratch."),
  wyvern_hatchling: wild("Wyvern Hatchling", 14, "Young, angry and already breathing smoke.", [{ item: "wyvern_hide", chance: 30 }]),
  grave_ghoul: wild("Grave Ghoul", 15, "Digs in old barrows for things best left there."),
  cave_bear: wild("Cave Bear", 16, "Does not like visitors.", [{ item: "bear_pelt", chance: 30 }]),
  ogre_brute: wild("Ogre Brute", 18, "Carries a tree trunk as a club."),
  frost_wraith: wild("Frost Wraith", 20, "Cold mist with a voice."),
  minotaur: wild("Minotaur", 22, "Guards ruins nobody remembers building."),
  basilisk: wild("Basilisk", 24, "Do not look it in the eye."),
  fire_drake: wild("Fire Drake", 27, "A dragon in all but size.", [{ item: "drake_scale", chance: 30 }]),
  troll_warlord: wild("Troll Warlord", 30, "Leads the hill clans by being the biggest.", [{ item: "troll_hide", chance: 30 }]),
  sand_wyrm: wild("Sand Wyrm", 32, "The ground shakes, then opens."),
  chimera: wild("Chimera", 35, "Three heads, three tempers.", [{ item: "chimera_hide", chance: 30 }]),
  elder_treant: wild("Elder Treant", 37, "The forest itself, very old and very cross."),
  bone_colossus: wild("Bone Colossus", 40, "Built from a thousand fallen heroes."),
  // More beasts for every part of the map.
  mud_toad: wild("Mud Toad", 2, "Fat, slimy and surprisingly bold."),
  crow_swarm: wild("Crow Swarm", 4, "A black cloud of beaks and noise."),
  wild_dog: wild("Wild Dog", 6, "Ran away from a farm long ago and forgot its manners.", [{ item: "hound_hide", chance: 30 }]),
  will_o_wisp: wild("Will-o'-Wisp", 13, "A friendly light that leads you somewhere unfriendly."),
  harpy: wild("Harpy", 17, "Half bird, half scream."),
  werewolf: wild("Werewolf", 21, "A traveller by day. Not by night.", [{ item: "wolf_pelt", chance: 40 }]),
  ice_troll: wild("Ice Troll", 26, "Its skin is frozen harder than iron.", [{ item: "troll_hide", chance: 35 }]),
  wyvern: wild("Wyvern", 29, "The hatchling, all grown up.", [{ item: "wyvern_hide", chance: 35 }]),
  lich_acolyte: wild("Lich Acolyte", 33, "Studies death and wants a fresh subject."),
  storm_giant: wild("Storm Giant", 38, "Its footsteps sound like thunder."),

  // The far edges of the map: level 42–50.
  manticore: wild("Manticore", 42, "A lion's body, a scorpion's tail, a man's grin.", [{ item: "chimera_hide", chance: 35 }]),
  dread_knight: wild("Dread Knight", 44, "Its armour is empty, yet it still fights."),
  ancient_wyrm: wild("Ancient Wyrm", 46, "Slept for a thousand years. You woke it.", [{ item: "drake_scale", chance: 40 }]),
  abyss_walker: wild("Abyss Walker", 48, "Steps out of shadows that should not be that deep."),
  // Five beasts on every level from 1 to 50 (see WILD_ZONES for where they live).
  dust_mouse: wild("Dust Mouse", 1, "Teeth, claws and endless hunger.", undefined, "swift"),
  pond_leech: wild("Pond Leech", 1, "A slow, slimy creature that is very hard to hurt.", undefined, "tank"),
  garden_spider: wild("Garden Spider", 1, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  ditch_toad: wild("Ditch Toad", 2, "Croaks once, then leaps at your face.", undefined, "tank"),
  magpie_flock: wild("Magpie Flock", 2, "Many wings, sharp beaks, no manners.", undefined, "swift"),
  barn_cat: wild("Barn Cat", 2, "Purrs, then scratches.", undefined, "swift"),
  sewer_rat: wild("Sewer Rat", 3, "Teeth, claws and endless hunger.", undefined, "swift"),
  shaggy_cur: wild("Shaggy Cur", 3, "Bites first and barks later.", [{ item: "hound_hide", chance: 25 }], "balanced"),
  ink_slug: wild("Ink Slug", 3, "A slow, slimy creature that is very hard to hurt.", undefined, "tank"),
  pickpocket: wild("Pickpocket", 3, "Wants your gold and does not ask nicely.", undefined, "balanced"),
  moss_spider: wild("Moss Spider", 4, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  young_boar: wild("Young Boar", 4, "Tusks first, thinking later.", [{ item: "boar_hide", chance: 25 }], "brute"),
  fen_toad: wild("Fen Toad", 4, "Croaks once, then leaps at your face.", undefined, "tank"),
  forest_wolf: wild("Forest Wolf", 5, "Hunts in packs and never forgets a scent.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  goblin_scout: wild("Goblin Scout", 5, "Small, loud, sneaky and never alone.", undefined, "swift"),
  wildcat: wild("Wildcat", 5, "Purrs, then scratches.", undefined, "swift"),
  raven_swarm: wild("Raven Swarm", 5, "Many wings, sharp beaks, no manners.", undefined, "swift"),
  highway_thug: wild("Highway Thug", 6, "Wants your gold and does not ask nicely.", undefined, "balanced"),
  rotting_corpse: wild("Rotting Corpse", 6, "Dead, but nobody told it.", undefined, "tank"),
  cave_spider: wild("Cave Spider", 6, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  mire_toad: wild("Mire Toad", 7, "Croaks once, then leaps at your face.", undefined, "tank"),
  goblin_slinger: wild("Goblin Slinger", 7, "Small, loud, sneaky and never alone.", undefined, "swift"),
  bristleback_boar: wild("Bristleback Boar", 7, "Tusks first, thinking later.", [{ item: "boar_hide", chance: 25 }], "brute"),
  mud_turtle: wild("Mud Turtle", 7, "A shell like a shield and jaws like a trap.", undefined, "tank"),
  grave_rat: wild("Grave Rat", 8, "Teeth, claws and endless hunger.", undefined, "swift"),
  toadstool_creeper: wild("Toadstool Creeper", 8, "Puffs spores and walks on its roots.", undefined, "tank"),
  hill_wolf: wild("Hill Wolf", 8, "Hunts in packs and never forgets a scent.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  poacher: wild("Poacher", 8, "Wants your gold and does not ask nicely.", undefined, "balanced"),
  marsh_adder: wild("Marsh Adder", 9, "Coils, scales and a bite full of poison.", undefined, "striker"),
  skeleton_soldier: wild("Skeleton Soldier", 9, "Bones that still remember their drill.", undefined, "balanced"),
  night_howler: wild("Night Howler", 9, "The howl freezes the blood before the fangs do.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  goblin_shaman: wild("Goblin Shaman", 9, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  river_troll: wild("River Troll", 10, "Heals as fast as you can cut it.", [{ item: "troll_hide", chance: 25 }], "brute"),
  marsh_wisp: wild("Marsh Wisp", 10, "A pretty light that leads you astray.", undefined, "swift"),
  bandit_archer: wild("Bandit Archer", 10, "Wants your gold and does not ask nicely.", undefined, "balanced"),
  feral_hound: wild("Feral Hound", 10, "Bites first and barks later.", [{ item: "hound_hide", chance: 25 }], "balanced"),
  spotted_lynx: wild("Spotted Lynx", 11, "Silent paws, sharp claws.", [{ item: "lynx_pelt", chance: 25 }], "swift"),
  barrow_wight: wild("Barrow Wight", 11, "Dead, but nobody told it.", undefined, "tank"),
  giant_leech: wild("Giant Leech", 11, "A slow, slimy creature that is very hard to hurt.", undefined, "tank"),
  orc_scout: wild("Orc Scout", 11, "Fights for loot, glory and the fun of it.", undefined, "striker"),
  clay_golem: wild("Clay Golem", 12, "Built, not born. It never tires.", undefined, "tank"),
  black_bear: wild("Black Bear", 12, "Big, shaggy and quicker than it looks.", [{ item: "bear_pelt", chance: 25 }], "brute"),
  venom_spider: wild("Venom Spider", 12, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  storm_crow: wild("Storm Crow", 12, "Many wings, sharp beaks, no manners.", undefined, "swift"),
  orc_brawler: wild("Orc Brawler", 13, "Fights for loot, glory and the fun of it.", undefined, "striker"),
  myconid: wild("Myconid", 13, "Puffs spores and walks on its roots.", undefined, "tank"),
  moor_ghost: wild("Moor Ghost", 13, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  cliff_harpy: wild("Cliff Harpy", 14, "Claws from above and a scream that hurts.", undefined, "swift"),
  tunnel_worm: wild("Tunnel Worm", 14, "The ground trembles, then swallows.", undefined, "tank"),
  moss_troll: wild("Moss Troll", 14, "Heals as fast as you can cut it.", [{ item: "troll_hide", chance: 25 }], "brute"),
  rogue_knight: wild("Rogue Knight", 14, "Armour, a blade and no mercy.", undefined, "tank"),
  iron_boar: wild("Iron Boar", 15, "Tusks first, thinking later.", [{ item: "boar_hide", chance: 25 }], "brute"),
  bog_hag: wild("Bog Hag", 15, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  pack_leader: wild("Pack Leader", 15, "Hunts in packs and never forgets a scent.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  stone_turtle: wild("Stone Turtle", 15, "A shell like a shield and jaws like a trap.", undefined, "tank"),
  ogre_youngling: wild("Ogre Youngling", 16, "Hungry, huge and not very clever.", undefined, "brute"),
  crypt_ghoul: wild("Crypt Ghoul", 16, "Dead, but nobody told it.", undefined, "tank"),
  giant_scorpion: wild("Giant Scorpion", 16, "Armoured claws and a tail that never misses.", undefined, "striker"),
  pit_viper: wild("Pit Viper", 16, "Coils, scales and a bite full of poison.", undefined, "striker"),
  mountain_lynx: wild("Mountain Lynx", 17, "Silent paws, sharp claws.", [{ item: "lynx_pelt", chance: 25 }], "swift"),
  skeleton_archer: wild("Skeleton Archer", 17, "Bones that still remember their drill.", undefined, "balanced"),
  orc_berserker: wild("Orc Berserker", 17, "Fights for loot, glory and the fun of it.", undefined, "striker"),
  hill_giant: wild("Hill Giant", 17, "Each step shakes the hills.", undefined, "brute"),
  grizzly: wild("Grizzly", 18, "Big, shaggy and quicker than it looks.", [{ item: "bear_pelt", chance: 25 }], "brute"),
  gloom_shade: wild("Gloom Shade", 18, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  young_wyvern: wild("Young Wyvern", 18, "Wings, a spiked tail and a foul temper.", [{ item: "wyvern_hide", chance: 25 }], "striker"),
  bandit_chief: wild("Bandit Chief", 18, "Wants your gold and does not ask nicely.", undefined, "balanced"),
  swamp_hydra: wild("Swamp Hydra", 19, "Cut off one head and two grow back.", [{ item: "chimera_hide", chance: 25 }], "brute"),
  granite_golem: wild("Granite Golem", 19, "Built, not born. It never tires.", undefined, "tank"),
  lake_lurker: wild("Lake Lurker", 19, "Tentacles rise from the dark water.", undefined, "brute"),
  thornback_troll: wild("Thornback Troll", 19, "Heals as fast as you can cut it.", [{ item: "troll_hide", chance: 25 }], "brute"),
  hedge_witch: wild("Hedge Witch", 19, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  dire_bear: wild("Dire Bear", 20, "Big, shaggy and quicker than it looks.", [{ item: "bear_pelt", chance: 25 }], "brute"),
  ogre_shaman: wild("Ogre Shaman", 20, "Hungry, huge and not very clever.", undefined, "brute"),
  desert_scorpion: wild("Desert Scorpion", 20, "Armoured claws and a tail that never misses.", undefined, "striker"),
  sky_harpy: wild("Sky Harpy", 20, "Claws from above and a scream that hurts.", undefined, "swift"),
  frost_wolf: wild("Frost Wolf", 21, "Hunts in packs and never forgets a scent.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  barrow_lord: wild("Barrow Lord", 21, "A crown of bone over a host of the dead.", undefined, "balanced"),
  iron_golem: wild("Iron Golem", 21, "Forged by forgotten smiths, it still stands guard.", undefined, "tank"),
  spore_lord: wild("Spore Lord", 21, "Puffs spores and walks on its roots.", undefined, "tank"),
  king_cobra: wild("King Cobra", 22, "Coils, scales and a bite full of poison.", undefined, "striker"),
  orc_warchief: wild("Orc Warchief", 22, "Fights for loot, glory and the fun of it.", undefined, "striker"),
  banshee: wild("Banshee", 22, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  fallen_knight: wild("Fallen Knight", 22, "Armour, a blade and no mercy.", undefined, "tank"),
  cave_troll: wild("Cave Troll", 23, "Heals as fast as you can cut it.", [{ item: "troll_hide", chance: 25 }], "brute"),
  rock_wyrm: wild("Rock Wyrm", 23, "The ground trembles, then swallows.", undefined, "tank"),
  storm_harpy: wild("Storm Harpy", 23, "Claws from above and a scream that hurts.", undefined, "swift"),
  rat_king: wild("Rat King", 23, "Teeth, claws and endless hunger.", undefined, "swift"),
  bone_mage: wild("Bone Mage", 23, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  frost_golem: wild("Frost Golem", 24, "Frozen through, and harder than iron.", undefined, "tank"),
  two_headed_ogre: wild("Two-Headed Ogre", 24, "Hungry, huge and not very clever.", undefined, "brute"),
  brood_mother: wild("Brood Mother", 24, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  labyrinth_guard: wild("Labyrinth Guard", 24, "Horns, an axe and a maze in its head.", undefined, "brute"),
  swamp_wyvern: wild("Swamp Wyvern", 25, "Wings, a spiked tail and a foul temper.", [{ item: "wyvern_hide", chance: 25 }], "striker"),
  rotwood_treant: wild("Rotwood Treant", 25, "An old tree that woke up angry.", undefined, "tank"),
  sand_stalker: wild("Sand Stalker", 25, "Armoured claws and a tail that never misses.", undefined, "striker"),
  moon_howler: wild("Moon Howler", 25, "The howl freezes the blood before the fangs do.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  skeleton_captain: wild("Skeleton Captain", 25, "Bones that still remember their drill.", undefined, "balanced"),
  snow_bear: wild("Snow Bear", 26, "Big, shaggy and quicker than it looks.", [{ item: "bear_pelt", chance: 25 }], "brute"),
  sea_serpent: wild("Sea Serpent", 26, "Coils, scales and a bite full of poison.", undefined, "striker"),
  troll_shaman: wild("Troll Shaman", 26, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  magma_golem: wild("Magma Golem", 26, "Built, not born. It never tires.", undefined, "tank"),
  swamp_drake: wild("Swamp Drake", 27, "Smaller than the great dragons, and no kinder.", [{ item: "drake_scale", chance: 25 }], "striker"),
  vengeful_spirit: wild("Vengeful Spirit", 27, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  ironshell_turtle: wild("Ironshell Turtle", 27, "A shell like a shield and jaws like a trap.", undefined, "tank"),
  cave_hydra: wild("Cave Hydra", 27, "Cut off one head and two grow back.", [{ item: "chimera_hide", chance: 25 }], "brute"),
  frost_giant: wild("Frost Giant", 28, "Each step shakes the hills.", undefined, "brute"),
  wererat: wild("Wererat", 28, "Teeth, claws and endless hunger.", undefined, "swift"),
  lesser_demon: wild("Lesser Demon", 28, "Smells of brimstone and wants your soul.", undefined, "striker"),
  river_kraken: wild("River Kraken", 28, "Tentacles rise from the dark water.", undefined, "brute"),
  bronze_golem: wild("Bronze Golem", 28, "Forged by forgotten smiths, it still stands guard.", undefined, "tank"),
  black_knight: wild("Black Knight", 29, "Armour, a blade and no mercy.", undefined, "tank"),
  shadow_wolf: wild("Shadow Wolf", 29, "Hunts in packs and never forgets a scent.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  ogre_chieftain: wild("Ogre Chieftain", 29, "Hungry, huge and not very clever.", undefined, "brute"),
  glacier_troll: wild("Glacier Troll", 29, "Frozen through, and harder than iron.", undefined, "tank"),
  plague_zombie: wild("Plague Zombie", 30, "Dead, but nobody told it.", undefined, "tank"),
  fire_salamander: wild("Fire Salamander", 30, "Coils, scales and a bite full of poison.", undefined, "striker"),
  wyvern_matriarch: wild("Wyvern Matriarch", 30, "Wings, a spiked tail and a foul temper.", [{ item: "wyvern_hide", chance: 25 }], "striker"),
  necromancer: wild("Necromancer", 30, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  stone_giant: wild("Stone Giant", 31, "Each step shakes the hills.", undefined, "brute"),
  ghoul_king: wild("Ghoul King", 31, "A crown of bone over a host of the dead.", undefined, "balanced"),
  iron_scorpion: wild("Iron Scorpion", 31, "Armoured claws and a tail that never misses.", undefined, "striker"),
  swamp_treant: wild("Swamp Treant", 31, "An old tree that woke up angry.", undefined, "tank"),
  fire_imp: wild("Fire Imp", 31, "Smells of brimstone and wants your soul.", undefined, "striker"),
  mountain_drake: wild("Mountain Drake", 32, "Smaller than the great dragons, and no kinder.", [{ item: "drake_scale", chance: 25 }], "striker"),
  grave_knight: wild("Grave Knight", 32, "Armour, a blade and no mercy.", undefined, "tank"),
  phantom: wild("Phantom", 32, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  ursine_titan: wild("Ursine Titan", 32, "Big, shaggy and quicker than it looks.", [{ item: "bear_pelt", chance: 25 }], "brute"),
  deep_worm: wild("Deep Worm", 33, "The ground trembles, then swallows.", undefined, "tank"),
  spider_queen: wild("Spider Queen", 33, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  frost_ogre: wild("Frost Ogre", 33, "Hungry, huge and not very clever.", undefined, "brute"),
  dire_werewolf: wild("Dire Werewolf", 33, "A man by day, a beast by night.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  tide_kraken: wild("Tide Kraken", 34, "Tentacles rise from the dark water.", undefined, "brute"),
  crystal_golem: wild("Crystal Golem", 34, "Built, not born. It never tires.", undefined, "tank"),
  hellhound: wild("Hellhound", 34, "Bites first and barks later.", [{ item: "hound_hide", chance: 25 }], "balanced"),
  gorgon: wild("Gorgon", 34, "Coils, scales and a bite full of poison.", undefined, "striker"),
  storm_wisp: wild("Storm Wisp", 34, "A pretty light that leads you astray.", undefined, "swift"),
  fire_giant: wild("Fire Giant", 35, "Each step shakes the hills.", undefined, "brute"),
  minotaur_lord: wild("Minotaur Lord", 35, "Horns, an axe and a maze in its head.", undefined, "brute"),
  seven_headed_hydra: wild("Seven-Headed Hydra", 35, "Cut off one head and two grow back.", [{ item: "chimera_hide", chance: 25 }], "brute"),
  shadow_sorcerer: wild("Shadow Sorcerer", 35, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  ice_drake: wild("Ice Drake", 36, "Smaller than the great dragons, and no kinder.", [{ item: "drake_scale", chance: 25 }], "striker"),
  bone_giant: wild("Bone Giant", 36, "Bones that still remember their drill.", undefined, "balanced"),
  ancient_turtle: wild("Ancient Turtle", 36, "A shell like a shield and jaws like a trap.", undefined, "tank"),
  wailing_spirit: wild("Wailing Spirit", 36, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  horned_demon: wild("Horned Demon", 36, "Smells of brimstone and wants your soul.", undefined, "striker"),
  thorn_treant: wild("Thorn Treant", 37, "An old tree that woke up angry.", undefined, "tank"),
  ice_colossus: wild("Ice Colossus", 37, "Frozen through, and harder than iron.", undefined, "tank"),
  scorpion_king: wild("Scorpion King", 37, "Armoured claws and a tail that never misses.", undefined, "striker"),
  ghost_lynx: wild("Ghost Lynx", 37, "Silent paws, sharp claws.", [{ item: "lynx_pelt", chance: 25 }], "swift"),
  death_knight: wild("Death Knight", 38, "Armour, a blade and no mercy.", undefined, "tank"),
  mountain_ogre: wild("Mountain Ogre", 38, "Hungry, huge and not very clever.", undefined, "brute"),
  werewolf_alpha: wild("Werewolf Alpha", 38, "A man by day, a beast by night.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  dune_wyrm: wild("Dune Wyrm", 38, "The ground trembles, then swallows.", undefined, "tank"),
  lava_drake: wild("Lava Drake", 39, "Smaller than the great dragons, and no kinder.", [{ item: "drake_scale", chance: 25 }], "striker"),
  lich: wild("Lich", 39, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  mithril_golem: wild("Mithril Golem", 39, "Forged by forgotten smiths, it still stands guard.", undefined, "tank"),
  deep_kraken: wild("Deep Kraken", 39, "Tentacles rise from the dark water.", undefined, "brute"),
  nightmare_hound: wild("Nightmare Hound", 39, "The howl freezes the blood before the fangs do.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  cloud_giant: wild("Cloud Giant", 40, "Each step shakes the hills.", undefined, "brute"),
  pit_fiend: wild("Pit Fiend", 40, "Smells of brimstone and wants your soul.", undefined, "striker"),
  fire_hydra: wild("Fire Hydra", 40, "Cut off one head and two grow back.", [{ item: "chimera_hide", chance: 25 }], "brute"),
  spectral_knight: wild("Spectral Knight", 40, "Armour, a blade and no mercy.", undefined, "tank"),
  elder_wyvern: wild("Elder Wyvern", 41, "Wings, a spiked tail and a foul temper.", [{ item: "wyvern_hide", chance: 25 }], "striker"),
  venom_wyrm: wild("Venom Wyrm", 41, "Coils, scales and a bite full of poison.", undefined, "striker"),
  plague_lord: wild("Plague Lord", 41, "A crown of bone over a host of the dead.", undefined, "balanced"),
  obsidian_golem: wild("Obsidian Golem", 41, "Built, not born. It never tires.", undefined, "tank"),
  harpy_queen: wild("Harpy Queen", 41, "Claws from above and a scream that hurts.", undefined, "swift"),
  storm_drake: wild("Storm Drake", 42, "Smaller than the great dragons, and no kinder.", [{ item: "drake_scale", chance: 25 }], "striker"),
  bone_dragon: wild("Bone Dragon", 42, "Old scales, old hunger, old fire.", [{ item: "drake_scale", chance: 25 }], "brute"),
  void_spider: wild("Void Spider", 42, "Eight legs, many eyes and a web across the path.", undefined, "swift"),
  soul_reaver: wild("Soul Reaver", 42, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  mountain_titan: wild("Mountain Titan", 43, "Each step shakes the hills.", undefined, "brute"),
  flame_demon: wild("Flame Demon", 43, "Smells of brimstone and wants your soul.", undefined, "striker"),
  ice_hydra: wild("Ice Hydra", 43, "Cut off one head and two grow back.", [{ item: "chimera_hide", chance: 25 }], "brute"),
  revenant: wild("Revenant", 43, "Dead, but nobody told it.", undefined, "tank"),
  oak_titan: wild("Oak Titan", 43, "An old tree that woke up angry.", undefined, "tank"),
  black_dragon: wild("Black Dragon", 44, "A true dragon: wings, fire and a hoard to guard.", [{ item: "drake_scale", chance: 25 }], "brute"),
  doom_knight: wild("Doom Knight", 44, "Armour, a blade and no mercy.", undefined, "tank"),
  frost_lich: wild("Frost Lich", 44, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  storm_kraken: wild("Storm Kraken", 44, "Tentacles rise from the dark water.", undefined, "brute"),
  shadow_dragon: wild("Shadow Dragon", 45, "Old scales, old hunger, old fire.", [{ item: "drake_scale", chance: 25 }], "brute"),
  void_scorpion: wild("Void Scorpion", 45, "Armoured claws and a tail that never misses.", undefined, "striker"),
  adamant_golem: wild("Adamant Golem", 45, "Forged by forgotten smiths, it still stands guard.", undefined, "tank"),
  dread_wraith: wild("Dread Wraith", 45, "A cold breath and a whisper from nowhere.", undefined, "swift"),
  giant_king: wild("Giant King", 45, "Each step shakes the hills.", undefined, "brute"),
  red_dragon: wild("Red Dragon", 46, "A true dragon: wings, fire and a hoard to guard.", [{ item: "drake_scale", chance: 25 }], "brute"),
  glacier_titan: wild("Glacier Titan", 46, "Frozen through, and harder than iron.", undefined, "tank"),
  elder_hydra: wild("Elder Hydra", 46, "Cut off one head and two grow back.", [{ item: "chimera_hide", chance: 25 }], "brute"),
  hellfire_knight: wild("Hellfire Knight", 46, "Armour, a blade and no mercy.", undefined, "tank"),
  archlich: wild("Archlich", 47, "Mutters dark words, and the air turns cold.", undefined, "striker"),
  leviathan: wild("Leviathan", 47, "Tentacles rise from the dark water.", undefined, "brute"),
  night_wyrm: wild("Night Wyrm", 47, "Old scales, old hunger, old fire.", [{ item: "drake_scale", chance: 25 }], "brute"),
  blight_treant: wild("Blight Treant", 47, "An old tree that woke up angry.", undefined, "tank"),
  werewolf_king: wild("Werewolf King", 47, "A man by day, a beast by night.", [{ item: "wolf_pelt", chance: 25 }], "striker"),
  sapphire_dragon: wild("Sapphire Dragon", 48, "A true dragon: wings, fire and a hoard to guard.", [{ item: "drake_scale", chance: 25 }], "brute"),
  archdemon: wild("Archdemon", 48, "Smells of brimstone and wants your soul.", undefined, "striker"),
  rune_golem: wild("Rune Golem", 48, "Forged by forgotten smiths, it still stands guard.", undefined, "tank"),
  bone_king: wild("Bone King", 48, "A crown of bone over a host of the dead.", undefined, "balanced"),
  gold_dragon: wild("Gold Dragon", 49, "A true dragon: wings, fire and a hoard to guard.", [{ item: "drake_scale", chance: 25 }], "brute"),
  fire_titan: wild("Fire Titan", 49, "Each step shakes the hills.", undefined, "brute"),
  void_horror: wild("Void Horror", 49, "Smells of brimstone and wants your soul.", undefined, "striker"),
  spectral_dragon: wild("Spectral Dragon", 49, "Old scales, old hunger, old fire.", [{ item: "drake_scale", chance: 25 }], "brute"),
  elder_basilisk: wild("Elder Basilisk", 49, "Coils, scales and a bite full of poison.", undefined, "striker"),
  elder_dragon: wild("Elder Dragon", 50, "A true dragon: wings, fire and a hoard to guard.", [{ item: "drake_scale", chance: 25 }], "brute"),
  lord_of_the_graves: wild("Lord of the Graves", 50, "A crown of bone over a host of the dead.", undefined, "balanced"),
  world_serpent: wild("World Serpent", 50, "Coils, scales and a bite full of poison.", undefined, "striker"),
  // The very edge of the map (280–300 steps): fiends EDGE.might times stronger than other monsters of their level, five of every level 40–50.
  ash_fiend: fiend("Ash Fiend", 40, "Born in a burnt-out forest and still smouldering.", undefined, "balanced"),
  grave_titan: fiend("Grave Titan", 40, "It climbed out of a hill that was really a tomb.", undefined, "brute"),
  basalt_colossus: fiend("Basalt Colossus", 40, "A mountain that learned to walk, slowly and angrily.", undefined, "tank"),
  edge_stalker: fiend("Edge Stalker", 40, "It hunts where the map ends and nobody looks back.", [{ item: "lynx_pelt", chance: 30 }], "swift"),
  blood_harpy: fiend("Blood Harpy", 40, "Its scream opens wounds before its claws do.", undefined, "striker"),
  cinder_wyvern: fiend("Cinder Wyvern", 41, "Its wings scatter live coals over the fields.", [{ item: "wyvern_hide", chance: 30 }], "striker"),
  iron_behemoth: fiend("Iron Behemoth", 41, "Its shell has turned a hundred swords.", undefined, "tank"),
  night_reaper: fiend("Night Reaper", 41, "It comes for the harvest, and you are the harvest.", undefined, "balanced"),
  howling_fury: fiend("Howling Fury", 41, "A wolf made of wind and hate.", [{ item: "wolf_pelt", chance: 30 }], "swift"),
  warlord_of_ruin: fiend("Warlord of Ruin", 41, "Every village he passes becomes a story about him.", undefined, "brute"),
  abyssal_hydra: fiend("Abyssal Hydra", 42, "Nine heads, and every one is hungry.", [{ item: "chimera_hide", chance: 30 }], "brute"),
  plague_wraith: fiend("Plague Wraith", 42, "Where it passes, the grass turns grey.", undefined, "swift"),
  obsidian_sentinel: fiend("Obsidian Sentinel", 42, "Guards a gate that no longer exists.", undefined, "tank"),
  doom_minotaur: fiend("Doom Minotaur", 42, "The labyrinth was built to keep it in. It got out.", undefined, "balanced"),
  venom_queen: fiend("Venom Queen", 42, "Mother of every spider you have ever killed.", undefined, "striker"),
  storm_roc: fiend("Storm Roc", 43, "A bird so big its shadow brings the night.", undefined, "striker"),
  bone_tyrant: fiend("Bone Tyrant", 43, "Rules a kingdom of the dead and wants more subjects.", undefined, "balanced"),
  frost_behemoth: fiend("Frost Behemoth", 43, "Winter walks on four legs here.", undefined, "brute"),
  shade_assassin: fiend("Shade Assassin", 43, "You never see the blade, only the dark it came from.", undefined, "swift"),
  granite_warden: fiend("Granite Warden", 43, "It has stood here since before the first king.", undefined, "tank"),
  hell_knight: fiend("Hell Knight", 44, "Sworn to a lord who lives below the world.", undefined, "balanced"),
  chaos_spawn: fiend("Chaos Spawn", 44, "Never the same shape twice, and always hungry.", undefined, "brute"),
  dragon_turtle: fiend("Dragon Turtle", 44, "Half dragon, half fortress.", [{ item: "drake_scale", chance: 25 }], "tank"),
  phantom_lynx: fiend("Phantom Lynx", 44, "Its paws leave no prints, only cold.", [{ item: "lynx_pelt", chance: 30 }], "swift"),
  kraken_lord: fiend("Kraken Lord", 44, "Drags whole ships, and travellers, into the dark.", undefined, "striker"),
  infernal_drake: fiend("Infernal Drake", 45, "Its breath melts armour like wax.", [{ item: "drake_scale", chance: 30 }], "striker"),
  soul_eater: fiend("Soul Eater", 45, "It does not want your gold. Only you.", undefined, "balanced"),
  mountain_behemoth: fiend("Mountain Behemoth", 45, "Shepherds take it for a hill until it stands up.", undefined, "brute"),
  adamant_sentinel: fiend("Adamant Sentinel", 45, "Forged from a metal no smith can work any more.", undefined, "tank"),
  wind_dancer: fiend("Wind Dancer", 45, "A blade-edged gust that laughs as it cuts.", undefined, "swift"),
  lich_king: fiend("Lich King", 46, "Death was only a promotion.", undefined, "balanced"),
  blood_titan: fiend("Blood Titan", 46, "Each step leaves a red pool.", undefined, "brute"),
  star_golem: fiend("Star Golem", 46, "Built from a fallen star, and still glowing.", undefined, "tank"),
  eclipse_wolf: fiend("Eclipse Wolf", 46, "When it hunts, the sun goes out.", [{ item: "wolf_pelt", chance: 30 }], "swift"),
  scourge_wyrm: fiend("Scourge Wyrm", 46, "Burrows under armies and swallows them whole.", undefined, "striker"),
  dread_dragon: fiend("Dread Dragon", 47, "Kings paid it tribute. It ate the kings anyway.", [{ item: "drake_scale", chance: 30 }], "brute"),
  fallen_seraph: fiend("Fallen Seraph", 47, "Once it sang in heaven. Now it only burns.", undefined, "striker"),
  tomb_colossus: fiend("Tomb Colossus", 47, "A giant made of every grave in the valley.", undefined, "tank"),
  ghost_reaver: fiend("Ghost Reaver", 47, "It walks through walls, shields and you.", undefined, "swift"),
  demon_general: fiend("Demon General", 47, "Commands a legion that waits below.", undefined, "balanced"),
  void_dragon: fiend("Void Dragon", 48, "Where it flies, the stars go missing.", [{ item: "drake_scale", chance: 30 }], "brute"),
  abyss_lord: fiend("Abyss Lord", 48, "Climbed up from the deep to see who rules up here.", undefined, "balanced"),
  living_fortress: fiend("Living Fortress", 48, "Its walls have teeth.", undefined, "tank"),
  storm_phantom: fiend("Storm Phantom", 48, "Lightning that learned to hunt.", undefined, "swift"),
  hellfire_scorpion: fiend("Hellfire Scorpion", 48, "Its sting is a spark from the pit.", undefined, "striker"),
  ancient_behemoth: fiend("Ancient Behemoth", 49, "Older than the river, and hungrier.", undefined, "brute"),
  dusk_empress: fiend("Dusk Empress", 49, "Her spells end days, and those who live in them.", undefined, "striker"),
  eternal_guardian: fiend("Eternal Guardian", 49, "It has never lost. It has never moved.", undefined, "tank"),
  shadow_hydra: fiend("Shadow Hydra", 49, "Its heads strike from places it is not.", [{ item: "chimera_hide", chance: 30 }], "swift"),
  archfiend: fiend("Archfiend", 49, "Smiles like a merchant, bargains like a devil.", undefined, "balanced"),
  lucifer: fiend("Lucifer", 50, "The morning star, fallen to the very edge of the world.", undefined, "balanced"),
  world_eater: fiend("World Eater", 50, "It began with the edge of the map. It is still eating.", undefined, "brute"),
  primordial_golem: fiend("Primordial Golem", 50, "Made before the gods learned to make anything else.", undefined, "tank"),
  black_wind: fiend("Black Wind", 50, "A storm of black wings that strips bones clean.", undefined, "swift"),
  apocalypse_dragon: fiend("Apocalypse Dragon", 50, "The last dragon. It means to be the last of everything.", [{ item: "drake_scale", chance: 30 }], "striker"),
  /** The arena boss: one shared life for everyone (see content/arena.ts). */
  horned_champion: { ...wild("Horned Champion", 40, "Bronze horns, a tower shield and a laugh like thunder."), hp: 15_000, xp: 0, gold: [0, 0] },
  ashen_dragon: wild("Ashen Dragon", 50, "Grey as cold ashes, hot as a forge.", [{ item: "drake_scale", chance: 50 }]),
  hollow_king: wild("Hollow King", 50, "A crown on an empty skull. It still remembers ruling."),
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
    hp: 2100,
    xp: 1050,
    hide: 5,
    trial: true,
  },
  // The Pitfighter's trial: the same fight, a living foe on the sand.
  // The Spiritcaller's trial: an old shaman and the spirits of his drum.
  trial_shaman: {
    ...wild("Ahto the Drum-Keeper", 50, "Grandmother Ulla's oldest pupil. The spirits of his drum take most of every blow; only poison slips past them."),
    hp: 2100,
    xp: 1050,
    hide: 5,
    trial: true,
  },
  // The Pathfinder's trial: a hunter who has never lost a trail.
  trial_hunter: {
    ...wild("Kell the Silent", 50, "Rhun's best tracker, wet with rain and quick as a lynx. He slips aside from almost every blow; only poison finds him."),
    hp: 2100,
    xp: 1050,
    hide: 5,
    trial: true,
  },
  // The Stormcaller's trial: Thessaly's old teacher in his tower.
  trial_sage: {
    ...wild("Old Corwen of the Tower", 50, "Thessaly's first teacher. A ward of storm-wind turns most blows aside; only poison creeps past it."),
    hp: 2100,
    xp: 1050,
    hide: 5,
    trial: true,
  },
  // The Nightblade's trial: the Masked One's best knife on the castle roofs.
  trial_rogue: {
    ...wild("Vesper the Unseen", 50, "The Masked One's best knife, a shadow on the wet castle roofs. He is never where your blow lands; only poison catches him."),
    hp: 2100,
    xp: 1050,
    hide: 5,
    trial: true,
  },
  trial_gladiator: {
    ...wild("Varro the Unbroken", 50, "Brakka's old champion: bronze greaves, a notched blade, scars as thick as hide. Blows barely get through; only poison bites."),
    hp: 2100,
    xp: 1050,
    hide: 5,
    trial: true,
  },
} as const satisfies Record<string, MonsterDef>;

/** A wild monster of the far lands: stats grow with its level. */
function wild(name: string, level: number, description: string, drops?: MonsterDef["drops"], shape: keyof typeof SHAPES = "balanced"): MonsterDef {
  const might = 1 + Math.max(0, level - MONSTER_MIGHT.fromLevel) * MONSTER_MIGHT.perLevel;
  const k = SHAPES[shape];
  const hp = Math.round(18 * level * might * k.hp);
  return {
    name,
    level,
    hp,
    strength: Math.round(3 * level * might),
    attack: Math.round(4.6 * level * might * k.attack),
    agility: Math.round(2.3 * level * might * k.agility),
    defense: Math.round(2.7 * level * might * k.defense),
    xp: Math.round(hp / 2),
    gold: [level, 2 * level + 2],
    description,
    drops,
  };
}

/** A fiend of the map's edge: a wild monster of its level and build, EDGE.might times stronger, with as much more experience and gold. */
function fiend(name: string, level: number, description: string, drops?: MonsterDef["drops"], shape: keyof typeof SHAPES = "balanced"): MonsterDef {
  const m = wild(name, level, description, drops, shape);
  const k = EDGE.might;
  const hp = Math.round(m.hp * k);
  return {
    ...m,
    hp,
    strength: Math.round(m.strength * k),
    attack: Math.round(m.attack * k),
    agility: Math.round(m.agility * k),
    defense: Math.round(m.defense * k),
    xp: Math.round(hp / 2),
    gold: [Math.round(m.gold[0] * k), Math.round(m.gold[1] * k)],
  };
}

export type MonsterKey = keyof typeof MONSTERS;

/** Animals standing in the city streets (each street tile has 1–2 of them). */
export const CITY_MONSTERS: MonsterKey[] = ["cellar_rat", "alley_cat", "stray_hound"];

/** Who attacks you outside the walls, by distance from the capital. */
export const WILD_ZONES: { upTo: number; monsters: MonsterKey[] }[] = [
  { upTo: 8, monsters: ["field_vole", "moss_slug", "burrow_rat", "mud_toad", "dust_mouse", "pond_leech", "garden_spider", "ditch_toad", "magpie_flock", "barn_cat"] },
  { upTo: 14, monsters: ["burrow_rat", "thorn_spider", "grey_wolf", "crow_swarm", "sewer_rat", "shaggy_cur", "ink_slug", "pickpocket", "moss_spider", "young_boar", "fen_toad"] },
  { upTo: 20, monsters: ["grey_wolf", "tusked_boar", "road_bandit", "wild_dog", "forest_wolf", "goblin_scout", "wildcat", "raven_swarm", "highway_thug", "rotting_corpse", "cave_spider"] },
  { upTo: 35, monsters: ["road_bandit", "marsh_lurker", "hill_goblin", "dire_wolf", "wild_dog", "mire_toad", "goblin_slinger", "bristleback_boar", "mud_turtle", "grave_rat", "toadstool_creeper", "hill_wolf", "poacher", "marsh_adder", "skeleton_soldier", "night_howler", "goblin_shaman"] },
  { upTo: 60, monsters: ["dire_wolf", "bog_troll", "shadow_lynx", "orc_raider", "stone_golem", "river_troll", "marsh_wisp", "bandit_archer", "feral_hound", "spotted_lynx", "barrow_wight", "giant_leech", "orc_scout", "clay_golem", "black_bear", "venom_spider", "storm_crow", "orc_brawler", "myconid", "moor_ghost"] },
  { upTo: 100, monsters: ["stone_golem", "will_o_wisp", "wyvern_hatchling", "grave_ghoul", "cave_bear", "harpy", "ogre_brute", "cliff_harpy", "tunnel_worm", "moss_troll", "rogue_knight", "iron_boar", "bog_hag", "pack_leader", "stone_turtle", "ogre_youngling", "crypt_ghoul", "giant_scorpion", "pit_viper", "mountain_lynx", "skeleton_archer", "orc_berserker", "hill_giant", "grizzly", "gloom_shade", "young_wyvern", "bandit_chief"] },
  { upTo: 150, monsters: ["ogre_brute", "frost_wraith", "werewolf", "minotaur", "basilisk", "ice_troll", "swamp_hydra", "granite_golem", "lake_lurker", "thornback_troll", "hedge_witch", "dire_bear", "ogre_shaman", "desert_scorpion", "sky_harpy", "frost_wolf", "barrow_lord", "iron_golem", "spore_lord", "king_cobra", "orc_warchief", "banshee", "fallen_knight", "cave_troll", "rock_wyrm", "storm_harpy", "rat_king", "bone_mage", "frost_golem", "two_headed_ogre", "brood_mother", "labyrinth_guard"] },
  { upTo: 200, monsters: ["basilisk", "ice_troll", "fire_drake", "wyvern", "troll_warlord", "sand_wyrm", "lich_acolyte", "swamp_wyvern", "rotwood_treant", "sand_stalker", "moon_howler", "skeleton_captain", "snow_bear", "sea_serpent", "troll_shaman", "magma_golem", "swamp_drake", "vengeful_spirit", "ironshell_turtle", "cave_hydra", "frost_giant", "wererat", "lesser_demon", "river_kraken", "bronze_golem", "black_knight", "shadow_wolf", "ogre_chieftain", "glacier_troll", "plague_zombie", "fire_salamander", "wyvern_matriarch", "necromancer", "stone_giant", "ghoul_king", "iron_scorpion", "swamp_treant", "fire_imp"] },
  { upTo: 250, monsters: ["sand_wyrm", "chimera", "elder_treant", "storm_giant", "bone_colossus", "manticore", "mountain_drake", "grave_knight", "phantom", "ursine_titan", "deep_worm", "spider_queen", "frost_ogre", "dire_werewolf", "tide_kraken", "crystal_golem", "hellhound", "gorgon", "storm_wisp", "fire_giant", "minotaur_lord", "seven_headed_hydra", "shadow_sorcerer", "ice_drake", "bone_giant", "ancient_turtle", "wailing_spirit", "horned_demon", "thorn_treant", "ice_colossus", "scorpion_king", "ghost_lynx", "death_knight", "mountain_ogre", "werewolf_alpha", "dune_wyrm", "lava_drake", "lich", "mithril_golem", "deep_kraken", "nightmare_hound", "cloud_giant", "pit_fiend", "fire_hydra", "spectral_knight", "elder_wyvern", "venom_wyrm", "plague_lord", "obsidian_golem", "harpy_queen"] },
  { upTo: EDGE.from, monsters: ["manticore", "dread_knight", "ancient_wyrm", "abyss_walker", "ashen_dragon", "hollow_king", "storm_drake", "bone_dragon", "void_spider", "soul_reaver", "mountain_titan", "flame_demon", "ice_hydra", "revenant", "oak_titan", "black_dragon", "doom_knight", "frost_lich", "storm_kraken", "shadow_dragon", "void_scorpion", "adamant_golem", "dread_wraith", "giant_king", "red_dragon", "glacier_titan", "elder_hydra", "hellfire_knight", "archlich", "leviathan", "night_wyrm", "blight_treant", "werewolf_king", "sapphire_dragon", "archdemon", "rune_golem", "bone_king", "gold_dragon", "fire_titan", "void_horror", "spectral_dragon", "elder_basilisk", "elder_dragon", "lord_of_the_graves", "world_serpent"] },
  { upTo: 300, monsters: ["ash_fiend", "grave_titan", "basalt_colossus", "edge_stalker", "blood_harpy", "cinder_wyvern", "iron_behemoth", "night_reaper", "howling_fury", "warlord_of_ruin", "abyssal_hydra", "plague_wraith", "obsidian_sentinel", "doom_minotaur", "venom_queen", "storm_roc", "bone_tyrant", "frost_behemoth", "shade_assassin", "granite_warden", "hell_knight", "chaos_spawn", "dragon_turtle", "phantom_lynx", "kraken_lord", "infernal_drake", "soul_eater", "mountain_behemoth", "adamant_sentinel", "wind_dancer", "lich_king", "blood_titan", "star_golem", "eclipse_wolf", "scourge_wyrm", "dread_dragon", "fallen_seraph", "tomb_colossus", "ghost_reaver", "demon_general", "void_dragon", "abyss_lord", "living_fortress", "storm_phantom", "hellfire_scorpion", "ancient_behemoth", "dusk_empress", "eternal_guardian", "shadow_hydra", "archfiend", "lucifer", "world_eater", "primordial_golem", "black_wind", "apocalypse_dragon"] },
];

export const COMBAT = {
  /** Chance (%) that a monster jumps at you on a step outside the walls. */
  /** No longer used for heroes: the Hunting skill decides (see HUNTING). */
  encounterChance: 28,
  /** Stepping back onto the tile you just left: the encounter chance is multiplied by this (%). */
  backtrackChance: 20,
  /** Chance to miss (the foe dodges): base + √(defender agility) − √(attacker agility), within limits. */
  missBase: 1,
  missMin: 0,
  missMax: 25,
  /** Critical hit: base + √(attacker strength) − √(defender strength), within limits. */
  critBase: 1,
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
  cityRespawnSeconds: 600,
  /** While someone fights an animal it is off the street, at most this long. */
  cityBusySeconds: 900,
  /** Health comes back by itself only for the Wildborn line (1 point every N / fastHealing seconds); for others only under a Regeneration aura (N / regen). */
  hpRegenSeconds: 18,
  /** After death you wake up in the Town Square with this share of health. */
  reviveHealthShare: 0.25,
};

/** Hunting: a skill like the others. Chance (%) that a monster jumps at you on a step = factor × √skill. */
/** Ripper skill: loot drops more often. Each new point is harder: chance (%) after a kill that drops something (wilds or city) = upPerSkill / skill. */
export const RIPPER = { startSkill: 10, maxSkill: 300, upPerSkill: 3 }; // skill-up chance: upPerSkill / skill %

/** Chance (%) that Ripper grows after a kill that drops something. */
export const ripperUpChance = (skill: number) => (skill >= RIPPER.maxSkill ? 0 : Math.round((RIPPER.upPerSkill / Math.max(1, skill)) * 100) / 100);

export const HUNTING = {
  startSkill: 10,
  maxSkill: 500,
  /** Encounter chance (%) = factor × √skill, rounded down: 6% at 10, 21% at 100, 46% at 500 (was 3 ×, cut by 30% on 17.12.2026). */
  factor: 2.1,
};

/** Encounter chance (%) for a Hunting skill. */
export const encounterChance = (hunting: number) => Math.floor(HUNTING.factor * Math.sqrt(Math.max(0, hunting)));
