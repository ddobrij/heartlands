import { CLASSES as CLASS_DEFS, CLASS_RULES as RULES, MASTERIES, UNBINDER, bonusLine } from "./classes";
// "What's ahead": everything players can already see but not use yet.
// Our own names; places sit near the spots from GAME_DESIGN.md.

export const STAGES: { stage: number; title: string; now?: boolean; items: string[] }[] = [
  {
    stage: 1,
    title: "First Days (done)",
    items: [
      "Wallet sign-in, heroes, levels and stat points",
      "The capital and the near lands, street animals and wild monsters",
      "Gold diggings, ore mine and the Weaponsmith's Forge",
      "Tavern chat, bank, market, pawnshop, parcels and the newcomer's guide",
      "Taming wild monsters: a pet walks and fights beside you",
    ],
  },
  {
    stage: 2,
    title: "Crafts and Trade (done)",
    items: [
      "Done: the whole 600 × 600 map, ten cities, travel maps and teleport",
      "Done: Glimmerdeep gems, The Pit, wild herbs, woodcutting, fishing in the Brightwater",
      "Done: alchemy — elixirs from herbs and fish, the first-aid kit",
      "Done: tailoring (hats, gloves, cloaks, boots) and carpentry (bows, staves, arrows)",
      "Done: gems in four sizes, setting gems, rings, bracelets and amulets",
      "Done: carving runes and signing gear with words",
      "Done: upgrading gear (up to +5) and tempering it with nut oil",
      "Done: poisoned weapons and gloves; 16 new monsters up to level 50",
      "Done: the auction house in every Market",
      "Done: 20 ores, 10 mines across the map (gold, ore, gems) and The Pit",
      "Done: merchant quests around Elmswatch, Greyhollow and Saltmarch",
      "Done: the Guild Hall with three daily tasks in every city",
      "Done: six rare recipes at the Jeweller",
      "Done: far monsters grow stronger; one blow never takes more than 60% of your health",
      "Done: gear never wears out; name your gear at the Engraver, once; the Herbalist's Stall in every city",
      "Done: gear sets (three pieces signed with one word), class words and the Green Hand signature",
      "Done: Adamant Ingot from all twenty ores and Champion's Hide, the strongest materials",
      "Done: break artifacts into gems and shards; four new high crystals",
    ],
  },
  {
    stage: 3,
    title: "Classes and Duels (done)",
    items: [
      "Done: six classes and twelve masteries, their trainers and the Unbinder",
      "Done: 45 spells and battle strikes: damage, healing, drain, sleep; mana comes back by itself",
      "Done: scrolls with extra spells — auras, forms and summons",
      "Done: the Horned Champion — one shared life, reward shared by damage",
      "Done: vampiric strikes, Last Stand and the Mirror spell",
      "Done: hero portraits",
      "Done: tournaments twice a day with level groups, prizes and a laurel",
    ],
  },
  {
    stage: 4,
    title: "Clans, Castles and Companions (done)",
    items: [
      "Done: clans — tag before the name, ranks, invitations, treasury, clan chat, healing clanmates and the clan rating",
      "Done: eight castles and sieges on a schedule — break the gate and the citadel; the clan that holds a castle gets luck for crafts and gathering",
      "Done: houses along the city walls — free rest, a chest, keys for friends, rooms to let, selling, and the road home",
      "Done: castle guards — the leader and officers hire up to five; attackers beat them before the gate",
      "Done: griffins, unicorns and emerald dragons — rare companions of the far lands that stay a whole day",
    ],
  },
  {
    stage: 5,
    title: "Dungeons and Legends (next)",
    now: true,
    items: [
      "The Mirrorlands",
      "Dragon Caverns and the Dragon King's lair",
      "The Necropolis, the Arcane Rift and the Abyss with its lords",
      "Raid bosses and unique artifacts",
      // Hidden on 2026-12-24 (owner's word): it confused players. Put the line back shortly before the work starts; RU/ES are still in lib/i18n.
      // "Onchain: artifacts and gear of level 50 and up and rare items become NFTs in your game wallet; the game pays the fee",
    ],
  },
];

export type Landmark = {
  name: string;
  x: number;
  y: number;
  stage: number;
  kind: "dungeon" | "place" | "city";
  description: string;
};

/** Places on the world map that open in later stages. */
export const LANDMARKS: Landmark[] = [
  { name: "The Mirrorlands", x: 5, y: 4, stage: 5, kind: "dungeon", description: "A world behind the looking glass." },
  { name: "Dragon Caverns", x: -226, y: -22, stage: 5, kind: "dungeon", description: "Dragons to tame, and the Dragon King's lair." },
  { name: "Arcane Rift", x: 297, y: 162, stage: 5, kind: "dungeon", description: "A canyon of wild magic and the Storm Sovereigns." },
  { name: "Gate of Sorrow", x: -53, y: 78, stage: 5, kind: "dungeon", description: "One of four gates into the Necropolis." },
  { name: "Gate of Pain", x: 28, y: 88, stage: 5, kind: "dungeon", description: "One of four gates into the Necropolis." },
  { name: "Gate of Despair", x: 32, y: -3, stage: 5, kind: "dungeon", description: "One of four gates into the Necropolis." },
  { name: "Gate of Torment", x: -47, y: 2, stage: 5, kind: "dungeon", description: "One of four gates into the Necropolis." },
  { name: "The Abyss", x: 252, y: -247, stage: 5, kind: "dungeon", description: "The Ferryman takes you down to the lords below." },
];

/** The class tree, built from content/classes.ts. */
export const CLASSES: { name: string; bonus: string; masteries: { name: string; bonus: string }[] }[] = Object.values(CLASS_DEFS).map((c) => ({
  name: c.name,
  bonus: [bonusLine(c.bonus), c.perk].filter(Boolean).join("; "),
  masteries: c.masteries.map((m) => ({ name: MASTERIES[m].name, bonus: [bonusLine(MASTERIES[m].bonus), MASTERIES[m].perk].filter(Boolean).join("; ") })),
}));

export const CLASS_RULES = [
  "Every hero starts as a Commoner.",
  `With ${RULES.classXp.toLocaleString("en")} experience you can choose one of six classes at its trainer (level × ${RULES.classGoldPerLevel} gold).`,
  `From level ${RULES.masteryLevel} each class branches into two masteries, trained in far corners of the world; the price is a trial, not gold.`,
  `A class can be changed by resetting your stats at ${UNBINDER.name} (level × ${RULES.resetGoldPerLevel.toLocaleString("en")} gold).`,
  "Trainers are listed on the World map. Each class and mastery has its own spells (see the Spellbook in your hero panel).",
];

/** Raid bosses (stage 5). Respawn times get a random spread. */
export const RAID_BOSSES: { name: string; where: string; hp: number; respawn: string; stage: number }[] = [
  { name: "The Horned Champion (open now)", where: "Proving Grounds", hp: 15_000, respawn: "a day, at a random moment", stage: 3 },
  { name: "The Dragon King", where: "Dragon Caverns", hp: 25_000, respawn: "about 21 h", stage: 5 },
  { name: "Lord of Sorrow", where: "The Necropolis", hp: 100_000, respawn: "about 28 h", stage: 5 },
  { name: "The Weeping Maiden", where: "The Necropolis", hp: 75_000, respawn: "about 21 h", stage: 5 },
  { name: "The Thorned Maiden", where: "The Necropolis", hp: 75_000, respawn: "about 21 h", stage: 5 },
  { name: "Four Storm Sovereigns", where: "Arcane Rift", hp: 25_000, respawn: "about a month", stage: 5 },
  { name: "72 Lords of the Abyss", where: "The Abyss", hp: 29_000, respawn: "28–162 h", stage: 5 },
];
