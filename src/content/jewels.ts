// Gems and worn artifacts (rings, bracelets, amulets). Our own names and numbers.

export type BonusStat = "attack" | "defense" | "agility" | "strength" | "life" | "mana" | "stamina" | "energy" | SpecialStat;
/** Rare bonuses, mostly from class signatures. What they do: see SPECIAL. */
export type SpecialStat = "knowledge" | "accuracy" | "ripper" | "poison" | "block" | "reflect" | "absorb" | "xp" | "gold" | "hunting" | "ripperPct" | CraftStat;
/** Points added to a gathering or craft skill (and Luck) while worn. */
export type CraftStat = "prospecting" | "mining" | "delving" | "herbalism" | "woodcutting" | "fishing" | "alchemy" | "luck";
export const CRAFT_STATS: CraftStat[] = ["prospecting", "mining", "delving", "herbalism", "woodcutting", "fishing", "alchemy", "luck"];
export const SPECIAL_STATS: SpecialStat[] = ["knowledge", "accuracy", "ripper", "poison", "block", "reflect", "absorb", "xp", "gold", "hunting", "ripperPct", ...CRAFT_STATS];
/** Bonuses shown as percents. */
export const PERCENT_STATS: readonly BonusStat[] = ["block", "reflect", "absorb", "xp", "gold", "hunting", "ripperPct"];
export type Bonus = Partial<Record<BonusStat, number>>;

export const STAT_LABEL: Record<BonusStat, string> = {
  attack: "Attack",
  defense: "Defense",
  agility: "Agility",
  strength: "Strength",
  life: "Life",
  mana: "Mana",
  stamina: "Stamina",
  energy: "Energy",
  knowledge: "Knowledge",
  accuracy: "Accuracy",
  ripper: "Ripper",
  poison: "Poison",
  block: "Block",
  reflect: "Reflect",
  absorb: "Absorption",
  xp: "Experience",
  gold: "Gold",
  hunting: "Hunting",
  ripperPct: "Ripper boost",
  prospecting: "Prospecting",
  mining: "Mining",
  delving: "Delving",
  herbalism: "Herbalism",
  woodcutting: "Woodcutting",
  fishing: "Fishing",
  alchemy: "Alchemy",
  luck: "Luck",
};

/** What the rare bonuses do (our own numbers). */
export const SPECIAL = {
  /** Each Knowledge point adds this many % to magic, so spells hit and heal harder. */
  knowledgeMagic: 0.5,
  /** Each Accuracy point: your own hit chance +accuracyHit % (never above COMBAT.hitMax), your foe's dodge chance −accuracyMiss %, your critical chance +accuracyCrit %. */
  accuracyHit: 0.5,
  accuracyMiss: 0.5,
  accuracyCrit: 0.25,
  /** Ripper: each point makes every monster drop this many % more likely. */
  ripperPercent: 1,
  /** Poison works like alchemy poison: each landed blow burns for 1 up to the whole sum of poison. */
  /** Block: chance (%) to stop an enemy blow completely; never above blockMax. */
  blockMax: 40,
  /** Reflect: share (%) of a blow's damage thrown back at the attacker; never above reflectMax. A killing blow is not thrown back. */
  reflectMax: 40,
  /** Absorption: share (%) of another hero's spell damage that never lands, in attacks in the wilds; never above absorbMax.
   *  A signature gives its full share on a piece of absorbLevel and above, less on lower ones. */
  absorbMax: 60,
  absorbLevel: 300,
  /** Gold (%) from gold mines that all worn things together can add; auras come on top. Experience has no cap. */
  goldMax: 100,
} as const;

export const SPECIAL_HELP: Record<SpecialStat, string> = {
  knowledge: `+${SPECIAL.knowledgeMagic}% spell strength per point`,
  accuracy: `your blows land ${SPECIAL.accuracyHit}% more often, foes dodge ${SPECIAL.accuracyMiss}% less and you crit ${SPECIAL.accuracyCrit}% more per point`,
  ripper: `monsters drop loot ${SPECIAL.ripperPercent}% more often per point`,
  poison: "each landed blow burns the foe for 1 up to all your poison, through any armour",
  block: `chance (%) to stop an enemy blow, at most ${SPECIAL.blockMax}%`,
  reflect: `share (%) of an enemy blow thrown back, at most ${SPECIAL.reflectMax}%`,
  absorb: `share (%) of spell damage from other heroes that never reaches you when they attack you in the wilds, at most ${SPECIAL.absorbMax}%`,
  xp: "more experience (%) from monsters; everything worn adds up, auras come on top",
  ripperPct: "your whole Ripper (skill, gear and auras) counts this many % higher, so monsters drop loot more often",
  hunting: "your Hunting skill counts this many % higher, so monsters jump at you more often",
  gold: `more gold (%) from gold mines; all worn things together give at most +${SPECIAL.goldMax}%, auras come on top`,
  prospecting: "Prospecting counts this many points higher: bigger nuggets (the skill itself grows as before)",
  mining: "Mining counts this many points higher: fewer misses in ore mines (the skill itself grows as before)",
  delving: "Delving counts this many points higher: fewer misses in gem mines (the skill itself grows as before)",
  herbalism: "Herbalism counts this many points higher: picked herbs grow back sooner (the skill itself grows as before)",
  woodcutting: "Woodcutting counts this many points higher: better wood, and felled trees grow back sooner (the skill itself grows as before)",
  fishing: "Fishing counts this many points higher: shorter waits and rarer catches (the skill itself grows as before)",
  alchemy: "Alchemy counts this many points higher: brews and vials fail less (the skill itself grows as before)",
  luck: "this many % more chance of success in crafts and gathering, added to castle luck (never above the castle luck cap)",
};

export type Stone = "ruby" | "pearl" | "emerald" | "topaz" | "obsidian" | "diamond" | "opal" | "amethyst" | "sapphire" | "chrysolite" | "jasper" | "jet";

/** What each stone adds when set into gear. */
/** `sizes`: the bonus of each size for rare stones (their stats are worth more per point than life or attack). */
export const STONES: Record<Stone, { name: string; stat: BonusStat; sizes?: readonly number[] }> = {
  ruby: { name: "Ruby", stat: "life" },
  pearl: { name: "Pearl", stat: "mana" },
  emerald: { name: "Emerald", stat: "strength" },
  topaz: { name: "Topaz", stat: "agility" },
  obsidian: { name: "Obsidian", stat: "attack" },
  diamond: { name: "Diamond", stat: "defense" },
  opal: { name: "Opal", stat: "block", sizes: [2, 4, 7, 12] },
  amethyst: { name: "Amethyst", stat: "accuracy", sizes: [2, 4, 8, 15] },
  sapphire: { name: "Sapphire", stat: "reflect", sizes: [2, 4, 8, 15] },
  chrysolite: { name: "Chrysolite", stat: "knowledge", sizes: [5, 10, 20, 40] },
  jasper: { name: "Jasper", stat: "ripper", sizes: [3, 6, 12, 25] },
  jet: { name: "Agate", stat: "poison", sizes: [5, 10, 20, 40] },
};

/** Sizes: 5 stones of one size make 1 of the next. Level is added to the gear's level. */
export const SIZES = [
  { label: "tiny", level: 8, bonus: 20 },
  { label: "small", level: 18, bonus: 40 },
  { label: "medium", level: 35, bonus: 80 },
  { label: "great", level: 50, bonus: 150 },
] as const;

/** What a worn thing looks like (its picture); it does not limit where it goes. */
export type ArtifactKind = "ring" | "bracelet" | "amulet";
/** Three artifact slots: any ring, bracelet, amulet or gem fits into any of them. */
export type ArtifactSlot = "art1" | "art2" | "art3";
export const ARTIFACT_SLOTS: ArtifactSlot[] = ["art1", "art2", "art3"];

/** Rare recipes at the Jeweller: exact ingredients, no Jewelcraft minimum. As in the old game the chance is
 *  the skill (at most combineMax, the same as for gems); a failure breaks one part picked at random.
 *  `id` only when a thing has a second recipe (the first one is known by `make`). */
export type Recipe = { id?: string; make: string; parts: Record<string, number> };
export const recipeId = (r: Recipe) => r.id ?? r.make;
export const RECIPES: Recipe[] = [
  { make: "crystal_of_creation", parts: { tiny_ruby: 1, tiny_pearl: 1, tiny_emerald: 1, tiny_topaz: 1, tiny_obsidian: 1, tiny_diamond: 1 } },
  { make: "hunters_trophy", parts: { wolf_pelt: 2, bear_pelt: 2, troll_hide: 2, lynx_pelt: 1 } },
  { make: "seaglass_circlet", parts: { tiny_aquamarine: 3, river_pearl: 2 } },
  { make: "lotus_charm", parts: { black_lotus: 3, shard_of_magic: 2, shard_of_life: 1 } },
  { make: "wyrmheart_bracelet", parts: { drake_scale: 3, chimera_hide: 2, medium_ruby: 1 } },
  { make: "starsteel_band", parts: { starsteel_ore: 3, moonsilver_ore: 3, small_diamond: 1 } },
  { make: "crystal_of_storms", parts: { medium_topaz: 2, medium_pearl: 2, shard_of_magic: 2 } },
  { make: "crystal_of_the_deep", parts: { medium_diamond: 2, medium_pearl: 2, sturgeon: 1 } },
  { make: "crystal_of_fury", parts: { great_obsidian: 1, medium_emerald: 2, shard_of_life: 2 } },
  { make: "crystal_of_eternity", parts: { great_ruby: 1, great_diamond: 1, river_pearl: 1, shard_of_knowledge: 2 } },
  // Knowledge (experience) and Luck (gold): five of a size make one of the next, worn as artifacts.
  { make: "stone_of_knowledge", parts: { shard_of_knowledge: 5 } },
  { make: "boulder_of_knowledge", parts: { stone_of_knowledge: 5 } },
  { make: "rock_of_knowledge", parts: { boulder_of_knowledge: 5 } },
  { make: "stone_of_luck", parts: { shard_of_luck: 5 } },
  { make: "boulder_of_luck", parts: { stone_of_luck: 5 } },
  { make: "rock_of_luck", parts: { boulder_of_luck: 5 } },
  { make: "crystal_of_happiness", parts: { shard_of_knowledge: 1, stone_of_knowledge: 1, boulder_of_knowledge: 1, shard_of_luck: 1, stone_of_luck: 1, boulder_of_luck: 1 } },
  { make: "lucky_sevens", parts: { fortunes_finch: 5 } },
  // Five hearts of one creature make its soul.
  { make: "soul_of_a_demon", parts: { heart_of_a_demon: 5 } },
  { make: "soul_of_an_angel", parts: { heart_of_an_angel: 5 } },
  { make: "soul_of_a_seraph", parts: { heart_of_a_seraph: 5 } },
  { make: "soul_of_a_phoenix", parts: { heart_of_a_phoenix: 5 } },
  { make: "soul_of_a_unicorn", parts: { heart_of_a_unicorn: 5 } },
  { make: "soul_of_a_dragon", parts: { heart_of_a_dragon: 5 } },
  // Souls together (owner's word, 2026-12-22): one of each named soul.
  { id: "angel_from_seraphs", make: "soul_of_an_angel", parts: { soul_of_a_seraph: 5 } },
  { make: "tariels_stone", parts: { soul_of_an_angel: 1, soul_of_a_seraph: 1, soul_of_a_phoenix: 1, soul_of_a_unicorn: 1, soul_of_a_dragon: 1 } },
  { make: "soul_of_a_saint", parts: { soul_of_a_seraph: 1, soul_of_an_angel: 1, soul_of_a_phoenix: 1, soul_of_a_unicorn: 1, soul_of_a_dragon: 1 } },
  { make: "soul_of_a_devil", parts: { soul_of_a_demon: 1, soul_of_a_dragon: 1, soul_of_a_unicorn: 1, soul_of_a_phoenix: 1, soul_of_a_seraph: 1 } },
];

/** Breaking a worn artifact at the Jeweller: gems of its main stone and shards, by its level. */
export const BREAKDOWN: { fromLevel: number; size: "tiny" | "small"; gems: number; shards: number }[] = [
  { fromLevel: 45, size: "small", gems: 2, shards: 2 },
  { fromLevel: 30, size: "small", gems: 1, shards: 1 },
  { fromLevel: 15, size: "tiny", gems: 2, shards: 1 },
  { fromLevel: 0, size: "tiny", gems: 1, shards: 0 },
];

export const JEWELS = {
  /** Gems to make one of the next size. */
  gemsToCombine: 5,
  /** Most tries in one go at the Jeweller (each one rolls its own luck). */
  maxTries: 100,
  /** Combining gems: chance = base + skill × perSkill, at most max. A failure cracks one stone. As in the old game: the skill, at most 90%. */
  combineBase: 0,
  combinePerSkill: 1,
  combineMax: 90,
  /** Identical worn artifacts to melt into a new one. */
  artifactsToCombine: 3,
  /** The new artifact sells at the pawnshop for this much (%) more than the three melted, on average. */
  meltProfit: 1,
  /** It is picked among things worth from this share of that sum up to the sum, or a little dearer (up to 1 / share). */
  meltBand: 0.75,
  /** The new artifact's level is at most Jewelcraft / this (and at least artifactMinLevel). */
  artifactLevelShare: 2,
  artifactMinLevel: 5,
  /** Setting a gem: chance = Enchanting × setFactor / √(gem level) (rounded up), at most setMax. A failure loses the gem. As in the old game: skill / √level. */
  setFactor: 1,
  setMax: 90,
  /** Different stones in one piece of gear. */
  /** One enhancement per piece: a single gem or a rune signature, never both. */
  gemsPerGear: 1,
};
