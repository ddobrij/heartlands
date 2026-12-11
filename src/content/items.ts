import type { ArtifactKind, Bonus, Stone } from "./jewels";
// Our own items. For now: what city animals drop. Crafting uses them later.

export type ItemDef = {
  name: string;
  description: string;
  /** Ores: what the smith gets from them later (attack or defense metal, power). */
  metal?: { kind: "attack" | "defense" | "any"; power: number };
  /** What the pawnshop pays before the Trading bonus. */
  price: number;
  /** Inventory group; ingredients when not set. Potions come in stage 2. */
  group?: "artifact" | "potion" | "scroll";
  /** Herbs: what an elixir made from it does (alchemy comes later). */
  herb?: { kind: "life" | "mana" | "attack" | "defense" | "stamina" | "poison"; power: number };
  /** Wood: its quality for bows and staves. */
  wood?: number;
  /** Pelts and hides: their quality for tailoring. */
  hide?: number;
  /** Nuts: their oil strength for tempering. */
  nut?: number;
  /** Gems: which stone and size (0 tiny … 3 great). */
  gem?: { stone: Stone; size: number };
  /** Rings, bracelets, amulets you wear. */
  wear?: { slot: ArtifactKind; level: number; bonus: Bonus };
};

export const ITEMS = {
  rat_pelt: { name: "Rat Pelt", description: "Thin grey fur. Tailors stitch it into gloves.", price: 2, hide: 1 },
  cat_pelt: { name: "Cat Pelt", description: "Soft striped fur. Good for caps.", price: 3, hide: 2 },
  hound_hide: { name: "Hound Hide", description: "Tough leather. Makes sturdy boots.", price: 5, hide: 4 },
  wolf_pelt: { name: "Wolf Pelt", description: "Thick grey fur. Warm and tough.", price: 8, hide: 6 },
  boar_hide: { name: "Boar Hide", description: "Bristly and hard as a board.", price: 10, hide: 8 },
  lynx_pelt: { name: "Lynx Pelt", description: "Spotted and silky. Rangers love it.", price: 15, hide: 12 },
  bear_pelt: { name: "Bear Pelt", description: "A huge, heavy fur.", price: 22, hide: 18 },
  troll_hide: { name: "Troll Hide", description: "Grey, stinking and almost unbreakable.", price: 30, hide: 25 },
  wyvern_hide: { name: "Wyvern Hide", description: "Scaly leather that shrugs off claws.", price: 42, hide: 35 },
  drake_scale: { name: "Drake Scales", description: "Hot to the touch, harder than iron.", price: 60, hide: 50 },
  champion_hide: { name: "Champion's Hide", description: "Cut from the Horned Champion's cloak. The best leather there is.", price: 300, hide: 120 },
  chimera_hide: { name: "Chimera Hide", description: "Three beasts' worth of leather.", price: 75, hide: 60 },
  // Gems (Glimmerdeep, the river; jewellers combine 5 into a bigger one).
  tiny_ruby: { name: "Tiny Ruby", description: "A red chip. Set into gear for life.", price: 20, group: "artifact", gem: { stone: "ruby", size: 0 } },
  tiny_pearl: { name: "Tiny Pearl", description: "A white pearl the size of a seed. Set into gear for mana.", price: 20, group: "artifact", gem: { stone: "pearl", size: 0 } },
  tiny_emerald: { name: "Tiny Emerald", description: "A green chip. Set into gear for strength.", price: 20, group: "artifact", gem: { stone: "emerald", size: 0 } },
  tiny_topaz: { name: "Tiny Topaz", description: "A golden chip. Set into gear for agility.", price: 20, group: "artifact", gem: { stone: "topaz", size: 0 } },
  tiny_obsidian: { name: "Tiny Obsidian", description: "A black chip. Set into gear for attack.", price: 20, group: "artifact", gem: { stone: "obsidian", size: 0 } },
  tiny_diamond: { name: "Tiny Diamond", description: "A bright chip. Set into gear for defense.", price: 20, group: "artifact", gem: { stone: "diamond", size: 0 } },
  small_ruby: { name: "Small Ruby", description: "A red stone the size of a pea. Set into gear for life.", price: 50, group: "artifact", gem: { stone: "ruby", size: 1 } },
  small_pearl: { name: "Small Pearl", description: "A white stone the size of a pea. Set into gear for mana.", price: 50, group: "artifact", gem: { stone: "pearl", size: 1 } },
  small_emerald: { name: "Small Emerald", description: "A green stone the size of a pea. Set into gear for strength.", price: 50, group: "artifact", gem: { stone: "emerald", size: 1 } },
  small_topaz: { name: "Small Topaz", description: "A golden stone the size of a pea. Set into gear for agility.", price: 50, group: "artifact", gem: { stone: "topaz", size: 1 } },
  small_obsidian: { name: "Small Obsidian", description: "A black stone the size of a pea. Set into gear for attack.", price: 50, group: "artifact", gem: { stone: "obsidian", size: 1 } },
  small_diamond: { name: "Small Diamond", description: "A bright stone the size of a pea. Set into gear for defense.", price: 50, group: "artifact", gem: { stone: "diamond", size: 1 } },
  medium_ruby: { name: "Ruby", description: "A fine red stone. Set into gear for life.", price: 140, group: "artifact", gem: { stone: "ruby", size: 2 } },
  medium_pearl: { name: "Pearl", description: "A fine white stone. Set into gear for mana.", price: 140, group: "artifact", gem: { stone: "pearl", size: 2 } },
  medium_emerald: { name: "Emerald", description: "A fine green stone. Set into gear for strength.", price: 140, group: "artifact", gem: { stone: "emerald", size: 2 } },
  medium_topaz: { name: "Topaz", description: "A fine golden stone. Set into gear for agility.", price: 140, group: "artifact", gem: { stone: "topaz", size: 2 } },
  medium_obsidian: { name: "Obsidian", description: "A fine black stone. Set into gear for attack.", price: 140, group: "artifact", gem: { stone: "obsidian", size: 2 } },
  medium_diamond: { name: "Diamond", description: "A fine bright stone. Set into gear for defense.", price: 140, group: "artifact", gem: { stone: "diamond", size: 2 } },
  great_ruby: { name: "Great Ruby", description: "A red stone as big as a walnut. Rare. Set into gear for life.", price: 400, group: "artifact", gem: { stone: "ruby", size: 3 } },
  river_pearl: { name: "River Pearl", description: "A big, perfect pearl from the Brightwater. Set into gear for mana.", price: 400, group: "artifact", gem: { stone: "pearl", size: 3 } },
  great_emerald: { name: "Great Emerald", description: "A green stone as big as a walnut. Rare. Set into gear for strength.", price: 400, group: "artifact", gem: { stone: "emerald", size: 3 } },
  great_topaz: { name: "Great Topaz", description: "A golden stone as big as a walnut. Rare. Set into gear for agility.", price: 400, group: "artifact", gem: { stone: "topaz", size: 3 } },
  great_obsidian: { name: "Great Obsidian", description: "A black stone as big as a walnut. Rare. Set into gear for attack.", price: 400, group: "artifact", gem: { stone: "obsidian", size: 3 } },
  great_diamond: { name: "Great Diamond", description: "A bright stone as big as a walnut. Rare. Set into gear for defense.", price: 400, group: "artifact", gem: { stone: "diamond", size: 3 } },

  // Letter-runes carved from rune stones; spell signatures with them.
  rune_a: { name: "Rune A", description: "A rune stone carved with the letter A.", price: 30, group: "artifact" },
  rune_b: { name: "Rune B", description: "A rune stone carved with the letter B.", price: 30, group: "artifact" },
  rune_c: { name: "Rune C", description: "A rune stone carved with the letter C.", price: 30, group: "artifact" },
  rune_d: { name: "Rune D", description: "A rune stone carved with the letter D.", price: 30, group: "artifact" },
  rune_e: { name: "Rune E", description: "A rune stone carved with the letter E.", price: 30, group: "artifact" },
  rune_f: { name: "Rune F", description: "A rune stone carved with the letter F.", price: 30, group: "artifact" },
  rune_g: { name: "Rune G", description: "A rune stone carved with the letter G.", price: 30, group: "artifact" },
  rune_h: { name: "Rune H", description: "A rune stone carved with the letter H.", price: 30, group: "artifact" },
  rune_i: { name: "Rune I", description: "A rune stone carved with the letter I.", price: 30, group: "artifact" },
  rune_j: { name: "Rune J", description: "A rune stone carved with the letter J.", price: 30, group: "artifact" },
  rune_k: { name: "Rune K", description: "A rune stone carved with the letter K.", price: 30, group: "artifact" },
  rune_l: { name: "Rune L", description: "A rune stone carved with the letter L.", price: 30, group: "artifact" },
  rune_m: { name: "Rune M", description: "A rune stone carved with the letter M.", price: 30, group: "artifact" },
  rune_n: { name: "Rune N", description: "A rune stone carved with the letter N.", price: 30, group: "artifact" },
  rune_o: { name: "Rune O", description: "A rune stone carved with the letter O.", price: 30, group: "artifact" },
  rune_p: { name: "Rune P", description: "A rune stone carved with the letter P.", price: 30, group: "artifact" },
  rune_q: { name: "Rune Q", description: "A rune stone carved with the letter Q.", price: 30, group: "artifact" },
  rune_r: { name: "Rune R", description: "A rune stone carved with the letter R.", price: 30, group: "artifact" },
  rune_s: { name: "Rune S", description: "A rune stone carved with the letter S.", price: 30, group: "artifact" },
  rune_t: { name: "Rune T", description: "A rune stone carved with the letter T.", price: 30, group: "artifact" },
  rune_u: { name: "Rune U", description: "A rune stone carved with the letter U.", price: 30, group: "artifact" },
  rune_v: { name: "Rune V", description: "A rune stone carved with the letter V.", price: 30, group: "artifact" },
  rune_w: { name: "Rune W", description: "A rune stone carved with the letter W.", price: 30, group: "artifact" },
  rune_x: { name: "Rune X", description: "A rune stone carved with the letter X.", price: 30, group: "artifact" },
  rune_y: { name: "Rune Y", description: "A rune stone carved with the letter Y.", price: 30, group: "artifact" },
  rune_z: { name: "Rune Z", description: "A rune stone carved with the letter Z.", price: 30, group: "artifact" },
  rune_space: { name: "Space Rune", description: "A blank rune for the gap between words.", price: 30, group: "artifact" },

  // Won from the Horned Champion with the killing blow.
  champions_horn: { name: "Champion's Horn", description: "Torn from the Horned Champion's helm. Still warm.", price: 2000, group: "artifact", wear: { slot: "amulet", level: 40, bonus: { attack: 100, strength: 60, life: 60 } } },
  // Rare recipes: made only by skilled jewellers.
  crystal_of_storms: { name: "Crystal of Storms", description: "Topaz and pearl, crackling with trapped lightning.", price: 3000, group: "artifact", wear: { slot: "ring", level: 55, bonus: { agility: 120, mana: 150 } } },
  crystal_of_the_deep: { name: "Crystal of the Deep", description: "Diamond and pearl, cold as the sea floor.", price: 3200, group: "artifact", wear: { slot: "bracelet", level: 60, bonus: { defense: 160, mana: 120 } } },
  crystal_of_fury: { name: "Crystal of Fury", description: "Obsidian and emerald. It is warm and angry.", price: 3800, group: "artifact", wear: { slot: "ring", level: 65, bonus: { attack: 180, strength: 100 } } },
  crystal_of_eternity: { name: "Crystal of Eternity", description: "Three great stones as one. Time seems slower around it.", price: 6000, group: "artifact", wear: { slot: "amulet", level: 75, bonus: { life: 300, defense: 150, mana: 150 } } },
  crystal_of_creation: { name: "Crystal of Creation", description: "Six stones fused into one. It glows every colour at once.", price: 900, group: "artifact", wear: { slot: "amulet", level: 30, bonus: { life: 80, defense: 80 } } },
  hunters_trophy: { name: "Hunter's Trophy", description: "Claws and fur of four great beasts, bound with sinew.", price: 800, group: "artifact", wear: { slot: "bracelet", level: 30, bonus: { strength: 60, agility: 60 } } },
  seaglass_circlet: { name: "Sea-Glass Circlet", description: "Cool to the touch, like river water.", price: 1100, group: "artifact", wear: { slot: "ring", level: 35, bonus: { mana: 150, agility: 60 } } },
  lotus_charm: { name: "Lotus Charm", description: "Black petals pressed in crystal. Poison turned to power.", price: 1400, group: "artifact", wear: { slot: "amulet", level: 40, bonus: { life: 100, mana: 100 } } },
  wyrmheart_bracelet: { name: "Wyrmheart Bracelet", description: "Drake scales around a ruby that beats like a heart.", price: 2000, group: "artifact", wear: { slot: "bracelet", level: 45, bonus: { life: 150, attack: 100 } } },
  starsteel_band: { name: "Starsteel Band", description: "Sky-metal and moon-metal, twisted together.", price: 2500, group: "artifact", wear: { slot: "ring", level: 50, bonus: { attack: 120, defense: 120 } } },

  // Worn artifacts: one ring, one bracelet, one amulet.
  silver_ring: { name: "Silver Ring", description: "Plain and pretty. Keeps you a little healthier.", price: 40, group: "artifact", wear: { slot: "ring", level: 8, bonus: { life: 20 } } },
  fencers_ring: { name: "Fencer's Ring", description: "Light fingers, quick feet.", price: 90, group: "artifact", wear: { slot: "ring", level: 15, bonus: { agility: 15, attack: 5 } } },
  guards_ring: { name: "Guard's Ring", description: "Worn by the captains of Hearthmere's watch.", price: 200, group: "artifact", wear: { slot: "ring", level: 25, bonus: { attack: 25, defense: 25 } } },
  ring_of_life: { name: "Ring of Life", description: "Warm, like a heartbeat.", price: 350, group: "artifact", wear: { slot: "ring", level: 35, bonus: { life: 80 } } },
  bronze_bracelet: { name: "Bronze Bracelet", description: "Green with age.", price: 30, group: "artifact", wear: { slot: "bracelet", level: 5, bonus: { life: 15 } } },
  hunters_bracelet: { name: "Hunter's Bracelet", description: "Carved bone beads on a leather cord.", price: 90, group: "artifact", wear: { slot: "bracelet", level: 15, bonus: { strength: 15 } } },
  bracelet_of_might: { name: "Bracelet of Might", description: "Heavy iron, heavier blows.", price: 300, group: "artifact", wear: { slot: "bracelet", level: 30, bonus: { strength: 30, attack: 30 } } },
  bone_amulet: { name: "Bone Amulet", description: "A little bone on a string. It hums.", price: 30, group: "artifact", wear: { slot: "amulet", level: 5, bonus: { mana: 15 } } },
  amulet_of_the_wise: { name: "Amulet of the Wise", description: "An eye carved in blue stone.", price: 160, group: "artifact", wear: { slot: "amulet", level: 20, bonus: { mana: 40, defense: 10 } } },
  guardian_amulet: { name: "Guardian Amulet", description: "A shield-shaped charm. Old soldiers swear by it.", price: 500, group: "artifact", wear: { slot: "amulet", level: 40, bonus: { defense: 60, life: 60 } } },

  arrow: { name: "Arrow", description: "A bow shoots one arrow each round.", price: 1 },
  rune_stone: { name: "Rune Stone", description: "A stone that hums faintly. Rune carvers want it.", price: 25 },
  copper_trinket: { name: "Copper Trinket", description: "A cheap ring someone lost in the gutter. Still, it helps a little.", price: 15, group: "artifact", wear: { slot: "ring", level: 1, bonus: { attack: 2, defense: 2 } } },

  // Ores: 10 attack metals for blades, 10 defense metals for armour (quality 1–10).
  copper_ore: { name: "Copper Ore", description: "Soft reddish ore. A weak blade metal.", price: 3, metal: { kind: "attack", power: 1 } },
  tin_ore: { name: "Tin Ore", description: "Grey and brittle. Better for blades than copper.", price: 5, metal: { kind: "attack", power: 2 } },
  iron_ore: { name: "Iron Ore", description: "Heavy dark ore. A real weapon metal.", price: 10, metal: { kind: "attack", power: 4 } },
  zinc_ore: { name: "Zinc Ore", description: "Pale ore. A weak armor metal.", price: 3, metal: { kind: "defense", power: 1 } },
  nickel_ore: { name: "Nickel Ore", description: "Silvery and tough. Good for plates.", price: 5, metal: { kind: "defense", power: 2 } },
  chromium_ore: { name: "Chromium Ore", description: "Hard and shiny. Strong armor metal.", price: 10, metal: { kind: "defense", power: 4 } },
  lead_ore: { name: "Lead Ore", description: "Heavy and dull. Blades from it are slow but honest.", price: 7, metal: { kind: "attack", power: 3 } },
  cobalt_ore: { name: "Cobalt Ore", description: "Blue-grey and hard. Holds a fine edge.", price: 14, metal: { kind: "attack", power: 5 } },
  tungsten_ore: { name: "Tungsten Ore", description: "So heavy it bends the cart. Makes brutal blades.", price: 19, metal: { kind: "attack", power: 6 } },
  titanium_ore: { name: "Titanium Ore", description: "Light and very strong. Smiths fight over it.", price: 25, metal: { kind: "attack", power: 7 } },
  platinum_ore: { name: "Platinum Ore", description: "Rare white metal. Kings' swords are made of it.", price: 32, metal: { kind: "attack", power: 8 } },
  adamantite_ore: { name: "Adamantite Ore", description: "Black, cold and nearly unbreakable.", price: 40, metal: { kind: "attack", power: 9 } },
  starsteel_ore: { name: "Starsteel Ore", description: "Fell from the sky long ago. The best blade metal there is.", price: 50, metal: { kind: "attack", power: 10 } },
  magnesium_ore: { name: "Magnesium Ore", description: "Light and bright. Fair armour metal.", price: 7, metal: { kind: "defense", power: 3 } },
  manganese_ore: { name: "Manganese Ore", description: "Dark and stubborn. Makes armour that will not dent.", price: 14, metal: { kind: "defense", power: 5 } },
  beryllium_ore: { name: "Beryllium Ore", description: "Pale green crystals of metal. Tough plates.", price: 19, metal: { kind: "defense", power: 6 } },
  antimony_ore: { name: "Antimony Ore", description: "Silvery and brittle alone, wonderful in armour.", price: 25, metal: { kind: "defense", power: 7 } },
  lithium_ore: { name: "Lithium Ore", description: "So light it almost floats. Armour you hardly feel.", price: 32, metal: { kind: "defense", power: 8 } },
  palladium_ore: { name: "Palladium Ore", description: "Rare and white. Shields of heroes.", price: 40, metal: { kind: "defense", power: 9 } },
  adamant_ingot: { name: "Adamant Ingot", description: "Smelted from every ore there is. Fits blades and armour alike; nothing is stronger.", price: 600, metal: { kind: "any", power: 30 } },
  moonsilver_ore: { name: "Moonsilver Ore", description: "Glows faintly at night. The best armour metal there is.", price: 50, metal: { kind: "defense", power: 10 } },

  // Herbs, wood, gems and fish (stage 2).
  wild_mint: { name: "Wild Mint", description: "Cool and fresh. Puts a spring in your step.", price: 3, herb: { kind: "stamina", power: 8 } },
  goldenroot: { name: "Goldenroot", description: "A hardy mountain root. Walkers chew it on long roads.", price: 11, herb: { kind: "stamina", power: 40 } },
  shepherds_purse: { name: "Shepherd's Purse", description: "A roadside weed. Heals a little.", price: 2, herb: { kind: "life", power: 5 } },
  marsh_arnica: { name: "Marsh Arnica", description: "Yellow flowers from wet ground. Clears the head.", price: 2, herb: { kind: "mana", power: 5 } },
  wild_hops: { name: "Wild Hops", description: "Bitter cones. Makes fighters bold.", price: 3, herb: { kind: "attack", power: 8 } },
  milkvetch: { name: "Milkvetch", description: "Tough little pods. Steadies the skin.", price: 3, herb: { kind: "defense", power: 8 } },
  hemlock: { name: "Hemlock", description: "Pretty and deadly. Poisoners like it.", price: 2, herb: { kind: "poison", power: -5 } },
  foxglove: { name: "Foxglove", description: "Purple bells. A little stops the heart.", price: 4, herb: { kind: "poison", power: -10 } },
  nightshade: { name: "Nightshade", description: "Shiny black berries. Never eat them.", price: 9, herb: { kind: "poison", power: -30 } },
  wolfsbane: { name: "Wolfsbane", description: "Blue hoods on tall stems. Hunters smear it on arrows.", price: 12, herb: { kind: "poison", power: -40 } },
  black_lotus: { name: "Black Lotus", description: "Grows only in the far wild. The deadliest flower known.", price: 25, herb: { kind: "poison", power: -80 } },
  yarrow: { name: "Yarrow", description: "Old soldiers' wound herb.", price: 6, herb: { kind: "life", power: 22 } },
  sweet_flag: { name: "Sweet Flag", description: "Fragrant reed root from riverbanks.", price: 6, herb: { kind: "mana", power: 20 } },
  thyme: { name: "Wild Thyme", description: "Strong-smelling hill herb.", price: 7, herb: { kind: "attack", power: 24 } },
  bitterleaf: { name: "Bitterleaf", description: "Leathery leaves that taste of iron.", price: 6, herb: { kind: "defense", power: 22 } },
  henbane: { name: "Henbane", description: "Sticky, smelly and dangerous.", price: 6, herb: { kind: "poison", power: -20 } },
  edelweiss: { name: "Edelweiss", description: "A white star from the high rocks.", price: 13, herb: { kind: "life", power: 48 } },
  night_jasmine: { name: "Night Jasmine", description: "Opens only after dark.", price: 11, herb: { kind: "mana", power: 42 } },
  valerian: { name: "Valerian", description: "Calms the hand, sharpens the eye.", price: 12, herb: { kind: "attack", power: 46 } },
  porcini: { name: "Porcini", description: "A fat brown mushroom. Hardy folk swear by it.", price: 12, herb: { kind: "defense", power: 45 } },
  death_cap: { name: "Death Cap", description: "One bite and the healers can't help.", price: 13, herb: { kind: "poison", power: -50 } },
  ginseng: { name: "Ginseng", description: "The king of healing roots.", price: 26, herb: { kind: "life", power: 100 } },
  moonroot: { name: "Moonroot", description: "Glows faintly at night. Mages pay well.", price: 26, herb: { kind: "mana", power: 100 } },
  ephedra: { name: "Ephedra", description: "Fire in a twig.", price: 26, herb: { kind: "attack", power: 100 } },
  mandrake: { name: "Mandrake", description: "Screams when pulled. Worth it.", price: 33, herb: { kind: "defense", power: 130 } },
  pine_log: { name: "Pine Log", description: "Soft, sappy wood. Arrows and kindling.", price: 4, wood: 4 },
  birch_log: { name: "Birch Log", description: "White bark, even grain.", price: 5, wood: 5 },
  ash_log: { name: "Ash Log", description: "Springy wood for bows and staves.", price: 10, wood: 10 },
  oak_log: { name: "Oak Log", description: "Hard and heavy. Lasts for ages.", price: 16, wood: 16 },
  yew_log: { name: "Yew Log", description: "The bowyer's favourite.", price: 28, wood: 28 },
  ironwood_log: { name: "Ironwood Log", description: "So hard it blunts axes.", price: 50, wood: 50 },
  lump_of_coal: { name: "Lump of Coal", description: "Smiths burn it hot.", price: 2, group: "artifact" },
  crystal_shard: { name: "Crystal Shard", description: "A clear shard. Enchanters use it.", price: 8, group: "artifact" },
  tiny_aquamarine: { name: "Tiny Aquamarine", description: "A sea-blue chip from the deep crystal mines. Jewellers want it for rare work.", price: 30, group: "artifact" },
  shard_of_life: { name: "Shard of Life", description: "Warm to the touch.", price: 35, group: "artifact" },
  shard_of_magic: { name: "Shard of Magic", description: "Crackles faintly.", price: 35, group: "artifact" },
  shard_of_luck: { name: "Shard of Luck", description: "Found by the lucky, for the lucky.", price: 45, group: "artifact" },
  shard_of_knowledge: { name: "Shard of Knowledge", description: "Whispers things you almost understand.", price: 45, group: "artifact" },
  gudgeon: { name: "Gudgeon", description: "A tiny bottom fish.", price: 1, herb: { kind: "life", power: 5 } },
  roach: { name: "Roach", description: "Silver and common.", price: 2, herb: { kind: "life", power: 8 } },
  old_boot: { name: "Old Boot", description: "Someone's lost boot. Full of water.", price: 1 },
  perch: { name: "Perch", description: "Striped and spiny.", price: 3, herb: { kind: "life", power: 10 } },
  crucian: { name: "Crucian", description: "A round golden fish.", price: 4, herb: { kind: "life", power: 15 } },
  sterlet: { name: "Sterlet", description: "A small sturgeon. Alchemists like it.", price: 8, herb: { kind: "mana", power: 30 } },
  bream: { name: "Bream", description: "Flat and bony.", price: 6, herb: { kind: "life", power: 20 } },
  zander: { name: "Zander", description: "A sharp-toothed hunter of the deep.", price: 10, herb: { kind: "mana", power: 50 } },
  pufferfish: { name: "Pufferfish", description: "Poisonous. Handle with care.", price: 12, herb: { kind: "poison", power: -60 } },
  snapping_turtle: { name: "Snapping Turtle", description: "It bites back.", price: 15 },
  carp: { name: "Carp", description: "A big old carp.", price: 20, herb: { kind: "life", power: 45 } },
  sturgeon: { name: "Sturgeon", description: "The river's giant. Its roe is worth a fortune.", price: 40, herb: { kind: "mana", power: 120 } },
  hazelnut: { name: "Hazelnut", description: "Weak oil for tempering gear at the Alchemist.", price: 3, nut: 10 },
  walnut: { name: "Walnut", description: "Good oil for tempering gear at the Alchemist.", price: 6, nut: 20 },
  cedar_nut: { name: "Cedar Nut", description: "Tiny and precious. The best tempering oil comes from it.", price: 12, nut: 40 },
  victors_laurel: { name: "Victor's Laurel", description: "A golden wreath for the winner of a tournament at the Proving Grounds.", price: 100 },
  // Scrolls: read one to learn its spell for good (see src/content/spells.ts).
  scroll_war_school: { name: "Scroll: War School", description: "Read it to learn War School for good. From level 10.", price: 60, group: "scroll" },
  scroll_greed: { name: "Scroll: Greed", description: "Read it to learn Greed for good. From level 15.", price: 90, group: "scroll" },
  scroll_regeneration: { name: "Scroll: Regeneration", description: "Read it to learn Regeneration for good. From level 15.", price: 90, group: "scroll" },
  scroll_hunter: { name: "Scroll: Hunter", description: "Read it to learn Hunter for good. From level 25.", price: 150, group: "scroll" },
  scroll_war_totem: { name: "Scroll: War Totem", description: "Read it to learn War Totem for good. From level 30.", price: 180, group: "scroll" },
  scroll_thorns: { name: "Scroll: Thorns", description: "Read it to learn Thorns for good. From level 35.", price: 210, group: "scroll" },
  scroll_wisdom: { name: "Scroll: Wisdom", description: "Read it to learn Wisdom for good. From level 40.", price: 240, group: "scroll" },
  scroll_guardian: { name: "Scroll: Guardian", description: "Read it to learn Guardian for good. From level 45.", price: 270, group: "scroll" },
  scroll_berserker_form: { name: "Scroll: Berserker Form", description: "Read it to learn Berserker Form for good. From level 20.", price: 120, group: "scroll" },
  scroll_beast_form: { name: "Scroll: Beast Form", description: "Read it to learn Beast Form for good. From level 40.", price: 240, group: "scroll" },
  scroll_storm_lord_form: { name: "Scroll: Storm Lord Form", description: "Read it to learn Storm Lord Form for good. From level 60.", price: 360, group: "scroll" },
  scroll_summon_wolf: { name: "Scroll: Summon Wolf", description: "Read it to learn Summon Wolf for good. From level 25.", price: 150, group: "scroll" },
  scroll_summon_golem: { name: "Scroll: Summon Golem", description: "Read it to learn Summon Golem for good. From level 45.", price: 270, group: "scroll" },
  scroll_summon_shade: { name: "Scroll: Summon Shade", description: "Read it to learn Summon Shade for good. From level 60.", price: 360, group: "scroll" },
} as const satisfies Record<string, ItemDef>;

export type ItemKey = keyof typeof ITEMS;

export function isItemKey(value: unknown): value is ItemKey {
  return typeof value === "string" && Object.hasOwn(ITEMS, value);
}
