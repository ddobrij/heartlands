// Icons for things, monsters, buildings and menus. The pictures are from
// game-icons.net (CC BY 3.0, authors in public/icons/CREDITS.txt and the Library).
// Each icon is one file public/icons/<name>.svg, drawn in the colour of the text.

import { ITEMS, type ItemDef } from "./items";

/** An icon and its colour (a Tailwind text colour class). */
export type IconRef = { name: string; tint: string };

const GEM_TINT: Record<string, string> = {
  ruby: "text-red-400",
  pearl: "text-zinc-100",
  emerald: "text-emerald-400",
  topaz: "text-amber-300",
  obsidian: "text-violet-300",
  diamond: "text-sky-200",
};

const HERB_TINT: Record<string, string> = {
  life: "text-red-300",
  mana: "text-sky-300",
  attack: "text-orange-300",
  defense: "text-zinc-300",
  stamina: "text-lime-300",
  poison: "text-lime-500",
};

const FISH = new Set(["gudgeon", "roach", "perch", "crucian", "bream", "carp", "sterlet", "zander", "sturgeon", "pufferfish"]);
const MUSHROOMS = new Set(["porcini", "death_cap"]);

const SPECIAL: Record<string, IconRef> = {
  arrow: { name: "arrow-cluster", tint: "text-zinc-300" },
  old_boot: { name: "leather-boot", tint: "text-amber-700" },
  snapping_turtle: { name: "turtle", tint: "text-emerald-500" },
  victors_laurel: { name: "laurel-crown", tint: "text-amber-300" },
  rune_stone: { name: "rune-stone", tint: "text-zinc-400" },
  lump_of_coal: { name: "coal-pile", tint: "text-zinc-500" },
  adamant_ingot: { name: "metal-bar", tint: "text-sky-300" },
  champions_horn: { name: "horned-helm", tint: "text-amber-300" },
  hunters_trophy: { name: "trophy", tint: "text-amber-300" },
};

/** The icon of a thing in the bag. */
export function itemIcon(key: string): IconRef {
  if (Object.hasOwn(SPECIAL, key)) return SPECIAL[key];
  if (key.startsWith("rune_")) return { name: "rune-stone", tint: "text-violet-300" };
  if (key.startsWith("scroll_")) return { name: "scroll-unfurled", tint: "text-amber-200" };
  if (key.startsWith("shard_") || key === "crystal_shard") return { name: "crystal-growth", tint: "text-sky-300" };
  const d = Object.hasOwn(ITEMS, key) ? (ITEMS[key as keyof typeof ITEMS] as ItemDef) : null;
  if (!d) return { name: "swap-bag", tint: "text-zinc-400" };
  if (FISH.has(key)) return { name: "double-fish", tint: d.herb?.kind === "poison" ? HERB_TINT.poison : "text-sky-300" };
  if (MUSHROOMS.has(key)) return { name: "mushroom", tint: d.herb ? HERB_TINT[d.herb.kind] : "text-amber-200" };
  if (d.herb) return { name: d.herb.kind === "poison" ? "death-skull" : "herbs-bundle", tint: HERB_TINT[d.herb.kind] };
  if (d.metal) return { name: "ore", tint: "text-stone-300" };
  if (d.gem) return { name: d.gem.stone === "pearl" ? "pearl-necklace" : "cut-diamond", tint: GEM_TINT[d.gem.stone] ?? "text-sky-200" };
  if (d.wear) {
    const name = d.wear.slot === "ring" ? "ring" : d.wear.slot === "amulet" ? "gem-pendant" : "bracer";
    return { name, tint: "text-amber-300" };
  }
  if (key === "tiny_aquamarine") return { name: "cut-diamond", tint: "text-cyan-300" };
  if (d.hide) return { name: "animal-hide", tint: "text-amber-600" };
  if (d.wood) return { name: "log", tint: "text-amber-700" };
  if (d.nut) return { name: "acorn", tint: "text-amber-500" };
  if (d.group === "potion") return { name: "round-potion", tint: "text-pink-300" };
  return { name: "swap-bag", tint: "text-zinc-400" };
}

/** Gear kinds (content/smithing GEAR_KINDS). */
export const GEAR_ICON: Record<string, string> = {
  weapon: "broadsword",
  armor: "breastplate",
  shield: "checked-shield",
  hat: "crested-helmet",
  gloves: "gauntlet",
  cloak: "cape",
  boots: "boots",
  bow: "pocket-bow",
  staff: "wizard-staff",
};

/** Monsters (content/monsters keys). */
export const MONSTER_ICON: Record<string, string> = {
  cellar_rat: "rat",
  alley_cat: "cat",
  stray_hound: "sitting-dog",
  field_vole: "rat",
  moss_slug: "grasping-slug",
  burrow_rat: "rat",
  thorn_spider: "spider-alt",
  grey_wolf: "wolf-head",
  tusked_boar: "boar",
  road_bandit: "bandit",
  marsh_lurker: "kraken-tentacle",
  hill_goblin: "goblin-head",
  dire_wolf: "wolf-howl",
  bog_troll: "troll",
  shadow_lynx: "lynx-head",
  orc_raider: "orc-head",
  stone_golem: "rock-golem",
  wyvern_hatchling: "wyvern",
  grave_ghoul: "shambling-zombie",
  cave_bear: "bear-head",
  ogre_brute: "ogre",
  frost_wraith: "ghost",
  minotaur: "minotaur",
  basilisk: "snake",
  fire_drake: "dragon-breath",
  troll_warlord: "troll",
  sand_wyrm: "worm-mouth",
  chimera: "hydra",
  elder_treant: "tree-face",
  bone_colossus: "skeleton",
  mud_toad: "frog",
  crow_swarm: "crow-dive",
  wild_dog: "sitting-dog",
  will_o_wisp: "sparkles",
  harpy: "harpy",
  werewolf: "werewolf",
  ice_troll: "ice-golem",
  wyvern: "wyvern",
  lich_acolyte: "skull-staff",
  storm_giant: "giant",
  manticore: "scorpion-tail",
  dread_knight: "black-knight-helm",
  ancient_wyrm: "spiked-dragon-head",
  abyss_walker: "daemon-skull",
  horned_champion: "horned-helm",
  ashen_dragon: "dragon-head",
  hollow_king: "crowned-skull",
  castle_gate: "gate",
  castle_citadel: "tower-flag",
  trial_warden: "metal-golem-head",
  griffin: "griffin-symbol",
  unicorn: "unicorn",
  emerald_dragon: "spiked-dragon-head",
  castle_guard_1: "crested-helmet",
  castle_guard_2: "crested-helmet",
  castle_guard_3: "crested-helmet",
  castle_guard_4: "crested-helmet",
  castle_guard_5: "crested-helmet",
  castle_guard_6: "crested-helmet",
  castle_guard_7: "crested-helmet",
  castle_guard_8: "crested-helmet",
};

export const monsterIcon = (key: string) => MONSTER_ICON[key] ?? "daemon-skull";

/** City buildings (content/world BuildingKey). */
export const BUILDING_ICON: Record<string, string> = {
  square: "village",
  gate: "gate",
  inn: "bed",
  tavern: "beer-stein",
  bank: "bank",
  market: "shop",
  pawnshop: "scales",
  engraver: "rune-stone",
  smithy: "anvil",
  shelter: "camping-tent",
  cartographer: "treasure-map",
  alchemist: "cauldron",
  tailor: "sewing-needle",
  herbshop: "herbs-bundle",
  guild: "knight-banner",
  jeweller: "cut-diamond",
  carpenter: "hand-saw",
};

/** Menus, places and actions. */
export const UI_ICON = {
  inventory: "backpack",
  map: "compass",
  world: "world",
  teleport: "magic-portal",
  character: "person",
  spells: "spell-book",
  talk: "chat-bubble",
  library: "book-pile",
  settings: "cog",
  clan: "knight-banner",
  top: "trophy",
  mail: "mailbox",
  mine: "mining",
  castle: "castle",
  house: "house",
  arena: "crossed-swords",
  city: "village",
  trainer: "teacher",
  fight: "sword-clash",
  flee: "run",
  herbs: "sickle",
  wood: "wood-axe",
  fish: "fishing-pole",
  dig: "war-pick",
  rest: "bed",
  health: "hearts",
  mana: "magic-swirl",
  stamina: "sprint",
  gold: "two-coins",
  potion: "round-potion",
  poison: "poison-bottle",
  gear: "broadsword",
  scroll: "scroll-unfurled",
  ahead: "crystal-ball",
} as const;

export type UiIcon = keyof typeof UI_ICON;

/** Every icon file the game uses (for the download script and the tests). */
export function allIconNames(): string[] {
  const set = new Set<string>([...Object.values(GEAR_ICON), ...Object.values(MONSTER_ICON), ...Object.values(BUILDING_ICON), ...Object.values(UI_ICON)]);
  for (const key of Object.keys(ITEMS)) set.add(itemIcon(key).name);
  for (const r of Object.values(SPECIAL)) set.add(r.name);
  set.add("swap-bag");
  set.add("daemon-skull");
  return [...set].sort();
}
