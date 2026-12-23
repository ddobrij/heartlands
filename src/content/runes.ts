// Runes and signatures. Our own letters, words and numbers.
// A jeweller carves letter-runes from rune stones; an enchanter spells a
// signature word with them on a clean weapon, armour or shield.

import type { ClassKey, MasteryKey } from "./classes";
import type { Bonus } from "./jewels";

export type Letter = "A"|"B"|"C"|"D"|"E"|"F"|"G"|"H"|"I"|"J"|"K"|"L"|"M"|"N"|"O"|"P"|"Q"|"R"|"S"|"T"|"U"|"V"|"W"|"X"|"Y"|"Z"|" ";

/** What each rune adds to the signed piece, and its level. */
export const RUNES: Record<Letter, { level: number; bonus: Bonus }> = {
  A: { level: 1, bonus: { strength: 1 } },
  B: { level: 2, bonus: { strength: 2 } },
  C: { level: 3, bonus: { strength: 3 } },
  D: { level: 4, bonus: { strength: 4 } },
  E: { level: 1, bonus: { life: 3 } },
  F: { level: 5, bonus: { strength: 5 } },
  G: { level: 6, bonus: { strength: 6 } },
  H: { level: 7, bonus: { strength: 7 } },
  I: { level: 1, bonus: { mana: 3 } },
  J: { level: 8, bonus: { attack: 12 } },
  K: { level: 4, bonus: { attack: 6 } },
  L: { level: 2, bonus: { attack: 2 } },
  M: { level: 3, bonus: { agility: 3 } },
  N: { level: 2, bonus: { agility: 2 } },
  O: { level: 1, bonus: { defense: 2 } },
  P: { level: 4, bonus: { agility: 4 } },
  Q: { level: 9, bonus: { agility: 9 } },
  R: { level: 2, bonus: { attack: 3 } },
  S: { level: 1, bonus: { agility: 1 } },
  T: { level: 2, bonus: { defense: 3 } },
  U: { level: 3, bonus: { life: 8 } },
  V: { level: 6, bonus: { defense: 8 } },
  W: { level: 5, bonus: { life: 12 } },
  X: { level: 8, bonus: { defense: 12 } },
  Y: { level: 6, bonus: { mana: 12 } },
  Z: { level: 9, bonus: { attack: 9, agility: 9 } },
  " ": { level: 3, bonus: { strength: 2, agility: 2 } },
};

export const LETTERS = Object.keys(RUNES) as Letter[];

/** "rune_a" … "rune_z", "rune_space". */
export const runeKey = (l: Letter) => (l === " " ? "rune_space" : `rune_${l.toLowerCase()}`);

export type SignableKind = "weapon" | "armor" | "shield" | "bow" | "staff";

export type Signature = {
  /** The word spelled with runes; also the new name's ending. */
  word: string;
  /** The piece's own attack or defense grows by this many percent. */
  boost: number;
  bonus: Bonus;
  /** Absorption (%) on a piece of SPECIAL.absorbLevel; lower pieces give less, in proportion to their level. */
  absorb?: number;
  kinds: SignableKind[];
  description: string;
  /** Class or mastery word: only heroes of that class line can sign it, and only they get its bonus. */
  cls?: ClassKey | MasteryKey;
  /** Newcomers' word: its bonus works only up to this hero level. */
  maxLevel?: number;
};

const ARMS: SignableKind[] = ["weapon", "bow", "staff"];
const GUARD: SignableKind[] = ["armor", "shield"];
const ALL: SignableKind[] = [...ARMS, ...GUARD];

export const SIGNATURES: Signature[] = [
  { word: "OAK", boost: 10, bonus: { defense: 10 }, kinds: GUARD, description: "Steady as an old tree." },
  { word: "FANG", boost: 15, bonus: { attack: 15 }, kinds: ARMS, description: "Bites a little deeper." },
  { word: "HEART", boost: 10, bonus: { life: 30 }, kinds: ALL, description: "A warm word. You feel tougher." },
  { word: "SWIFT", boost: 15, bonus: { agility: 30 }, kinds: ALL, description: "Lighter in the hand." },
  { word: "EMBER", boost: 20, bonus: { attack: 30, strength: 10 }, kinds: ARMS, description: "It glows when it strikes." },
  { word: "STARLIGHT", boost: 20, bonus: { mana: 60 }, kinds: ALL, description: "Faint silver letters." },
  { word: "STONE WALL", boost: 25, bonus: { defense: 40 }, kinds: GUARD, description: "Blows slide off it." },
  { word: "IRON WILL", boost: 30, bonus: { life: 60, defense: 20 }, kinds: ALL, description: "Hard to break, harder to kill." },
  { word: "STORM BLADE", boost: 40, bonus: { attack: 60 }, kinds: ARMS, description: "Thunder rolls when it is drawn." },
  { word: "OLD KING", boost: 50, bonus: { strength: 50, life: 50 }, kinds: ALL, description: "A crown's old oath, carved again." },
  { word: "DRAGON HEART", boost: 60, bonus: { life: 120, attack: 40 }, kinds: ALL, description: "The strongest word anyone knows." },
  // Herbalists' word: while a piece with it is worn, Herbalism gets a second skill-up roll.
  { word: "GREEN HAND", boost: 5, bonus: { life: 15 }, kinds: ALL, description: "Herbalists' word. While worn, Herbalism grows about twice as fast." },
  // Hunters' word: monsters drop loot more often.
  { word: "SHARP EYE", boost: 15, bonus: { ripper: 15 }, kinds: ALL, description: "Hunters' word. Monsters drop loot more often." },
  // Experience words: more experience from monsters (all worn things together at most +100%).
  { word: "LIGHT", boost: 10, bonus: { xp: 20 }, kinds: ALL, description: "Every fight teaches a little more." },
  { word: "DUSK", boost: 10, bonus: { xp: 10 }, kinds: ALL, description: "Lessons learned in the half-dark." },
  // Newcomers' words: strong, but silent once the hero is past level 50.
  { word: "JOY", boost: 5, bonus: { xp: 25 }, kinds: ALL, maxLevel: 50, description: "Newcomers' word. Works up to level 50." },
  { word: "GREAT JOY", boost: 5, bonus: { xp: 30 }, kinds: ALL, maxLevel: 50, description: "Newcomers' word. Works up to level 50." },
  { word: "SHEER LUCK", boost: 5, bonus: { xp: 40 }, kinds: ALL, maxLevel: 50, description: "Newcomers' word. Works up to level 50." },
  // Class words: a full set of three only works for heroes of that class line.
  { word: "SPELLBOUND", boost: 30, bonus: { mana: 60 }, kinds: ALL, description: "Spellweavers' word. A full set strengthens spells." },
  { word: "OATHSWORN", boost: 30, bonus: { attack: 30 }, kinds: ALL, description: "Sworn Blades' word." },
  { word: "DAWNGUARD", boost: 30, bonus: { defense: 30 }, kinds: ALL, description: "Lightwardens' word." },
  { word: "GRAVEBOUND", boost: 30, bonus: { mana: 40, life: 20 }, kinds: ALL, description: "Gravecallers' word. A full set strengthens spells." },
  { word: "WILDFIRE", boost: 30, bonus: { attack: 25, agility: 10 }, kinds: ALL, description: "Wildborn word." },
  { word: "GREENWOOD", boost: 30, bonus: { defense: 25, agility: 10 }, kinds: ALL, description: "Grovekeepers' word." },
  // Class and mastery words: one set of phrases per class and mastery.
  // Sworn Blades
  { word: "THE ONE TRUE OATH BLADE OF SWORN KNIGHT", boost: 95, bonus: { strength: 160 }, kinds: ["weapon"], cls: "sworn_blade", description: "Sworn Blades' blade. Works only for Sworn Blades." },
  { word: "THE ONLY TRUE OATH PLATE OF SWORN BLADES", boost: 95, bonus: { agility: 160 }, kinds: ["armor"], cls: "sworn_blade", description: "Sworn Blades' armour. Works only for Sworn Blades." },
  { word: "EDGE OF THE DUELLING MASTER", boost: 50, bonus: { accuracy: 12 }, kinds: ["weapon"], cls: "sworn_blade", description: "Sworn Blades' blade. Works only for Sworn Blades." },
  // Lightwardens
  { word: "THE HOLY DAWN BLADE OF THE LANTERN HOST", boost: 95, bonus: { mana: 240 }, kinds: ["weapon"], cls: "lightwarden", description: "Lightwardens' blade. Works only for Lightwardens." },
  { word: "THE WHOLE PLATE OF THE DAWN WATCHMEN", boost: 95, bonus: { life: 240 }, kinds: ["armor"], cls: "lightwarden", description: "Lightwardens' armour. Works only for Lightwardens." },
  { word: "THE BRIGHT WALL OF THE LANTERN BEARERS", boost: 95, bonus: { reflect: 20 }, kinds: ["shield"], cls: "lightwarden", description: "Lightwardens' shield. Works only for Lightwardens." },
  // Wildborn
  { word: "GREAT STORM MAUL CARVED FOR THE WILDBORN", boost: 95, bonus: { strength: 210 }, kinds: ["weapon"], cls: "wildborn", description: "Wildborn blade. Works only for Wildborn." },
  { word: "WOLFHIDE HAUBERK TANNED BY THE WILD ONES", boost: 70, bonus: { reflect: 18 }, kinds: ["armor"], cls: "wildborn", description: "Wildborn armour. Works only for Wildborn." },
  // Spellweavers
  { word: "HIGH ROBE OF THE FIRST WEAVER OF THE ART", boost: 95, bonus: { knowledge: 25 }, kinds: ["armor"], cls: "spellweaver", description: "Spellweavers' armour. Works only for Spellweavers." },
  { word: "ROBE OF AN APPRENTICE", boost: 25, bonus: { mana: 100 }, kinds: ["armor"], cls: "spellweaver", description: "Spellweavers' armour. Works only for Spellweavers." },
  { word: "ROBE OF THE OLDEST SPELLSMITH", boost: 90, bonus: { mana: 160 }, kinds: ["armor"], cls: "spellweaver", description: "Spellweavers' armour. Works only for Spellweavers." },
  // Gravecallers
  { word: "SHROUD OF THE LORD OF RESTLESS SPIRITS", boost: 95, bonus: { life: 200 }, kinds: ["armor"], cls: "gravecaller", description: "Gravecallers' armour. Works only for Gravecallers." },
  { word: "SHADE OF BARROWS", boost: 40, bonus: { life: 100 }, kinds: ["armor"], cls: "gravecaller", description: "Gravecallers' armour. Works only for Gravecallers." },
  { word: "SHROUD OF THE BLOODLESS KINGS", boost: 70, bonus: { life: 150 }, kinds: ["armor"], cls: "gravecaller", description: "Gravecallers' armour. Works only for Gravecallers." },
  // Grovekeepers
  { word: "MOSS OF THE OLD OAK", boost: 40, bonus: { agility: 100 }, kinds: ["armor"], cls: "grovekeeper", description: "Grovekeepers' armour. Works only for Grovekeepers." },
  { word: "CLOAK OF THE FOUR GREEN WINDS", boost: 95, bonus: { agility: 150 }, kinds: ["armor"], cls: "grovekeeper", description: "Grovekeepers' armour. Works only for Grovekeepers." },
  { word: "BARK MANTLE OF THE WARDEN OF THE GROVES", boost: 95, bonus: { reflect: 22 }, kinds: ["armor"], cls: "grovekeeper", description: "Grovekeepers' armour. Works only for Grovekeepers." },
  // Hexlords
  { word: "A CURSED ROD OF THE HEX QUEENS FAVOURITE", boost: 60, bonus: { knowledge: 50 }, kinds: ["staff"], cls: "hexlord", description: "Hexlords' staff. Works only for Hexlords." },
  { word: "FINE BLACK ROBE OF THE GREAT HEX SPINNER", boost: 80, bonus: { mana: 400 }, kinds: ["armor"], cls: "hexlord", description: "Hexlords' armour. Works only for Hexlords." },
  { word: "UNBREAKABLE WARD OF THE CRUEL HEX WEAVER", boost: 50, bonus: { mana: 333 }, kinds: ["shield"], cls: "hexlord", description: "Hexlords' shield. Works only for Hexlords." },
  // Starseers
  { word: "SILVER STAR STAFF OF ONE WHO READS SKIES", boost: 60, bonus: { knowledge: 40 }, kinds: ["staff"], cls: "starseer", description: "Starseers' staff. Works only for Starseers." },
  { word: "FINE NIGHT ROBE OF THE ELDEST STARSEERS", boost: 75, bonus: { mana: 300, life: 300 }, kinds: ["armor"], cls: "starseer", description: "Starseers' armour. Works only for Starseers." },
  { word: "LAST GUARD OF THE FALLING STARS CHOIRS", boost: 25, bonus: { knowledge: 50, agility: 300 }, kinds: ["shield"], cls: "starseer", description: "Starseers' shield. Works only for Starseers." },
  // Nightblades
  { word: "QUIET CURVED KNIFE OF THE MASKED SHADOWS", boost: 90, bonus: { poison: 300 }, kinds: ["weapon"], cls: "nightblade", description: "Nightblades' blade. Works only for Nightblades." },
  { word: "THE VENOM SOAKED CLOAK OF THE NIGHTBLADE", boost: 80, bonus: { poison: 200 }, absorb: 20, kinds: ["armor"], cls: "nightblade", description: "Nightblades' armour. Works only for Nightblades." },
  { word: "SWIFT NEEDLE OF THE QUIET HEART STOPPER", boost: 75, bonus: { life: 333 }, kinds: ["weapon"], cls: "nightblade", description: "Nightblades' blade. Works only for Nightblades." },
  // Ironknights
  { word: "STORMFAST TWIN SWORDS OF THE IRON KNIGHT", boost: 85, bonus: { accuracy: 33 }, kinds: ["weapon"], cls: "ironknight", description: "Ironknights' blade. Works only for Ironknights." },
  { word: "FLAWLESS STEEL PLATE OF THE IRON KNIGHTS", boost: 100, bonus: { agility: 300 }, absorb: 60, kinds: ["armor"], cls: "ironknight", description: "Ironknights' armour. Works only for Ironknights." },
  { word: "THE TALL TOWER SHIELD OF STEELHAND MEN", boost: 100, bonus: { attack: 333 }, kinds: ["shield"], cls: "ironknight", description: "Ironknights' shield. Works only for Ironknights." },
  // Duskwardens
  { word: "THE GLOOMING BLADE OF THE DUSK WARDENER", boost: 100, bonus: { agility: 300 }, kinds: ["weapon"], cls: "duskwarden", description: "Duskwardens' blade. Works only for Duskwardens." },
  { word: "FLAWLESS NIGHT PLATE OF A DUSK WARDEN", boost: 100, bonus: { life: 300 }, absorb: 60, kinds: ["armor"], cls: "duskwarden", description: "Duskwardens' armour. Works only for Duskwardens." },
  { word: "LAST BULWARK OF ONE WHO LOST THE MORNING", boost: 100, bonus: { block: 30 }, kinds: ["shield"], cls: "duskwarden", description: "Duskwardens' shield. Works only for Duskwardens." },
  { word: "ENDLESS TWILIGHT GUARD OF THE DUSKWARDEN", boost: 100, bonus: { agility: 333 }, kinds: ["shield"], cls: "duskwarden", description: "Duskwardens' shield. Works only for Duskwardens." },
  // Truthseekers
  { word: "BLADE OF HOLY JUDGEMENT OF A TRUTHSEEKER", boost: 75, bonus: { life: 250 }, kinds: ["weapon"], cls: "truthseeker", description: "Truthseekers' blade. Works only for Truthseekers." },
  { word: "FLAWLESS ROBE OF THE GREAT SACRED JUDGES", boost: 70, bonus: { life: 400 }, kinds: ["armor"], cls: "truthseeker", description: "Truthseekers' armour. Works only for Truthseekers." },
  { word: "SIGIL OF THE TRUTH OF THE HIGH TRIBUNALS", boost: 88, bonus: { knowledge: 44 }, kinds: ["shield"], cls: "truthseeker", description: "Truthseekers' shield. Works only for Truthseekers." },
  // Bonelords
  { word: "BLADE OF THE PALE RIDER WITH A BONE HILT", boost: 80, bonus: { strength: 300 }, kinds: ["weapon"], cls: "bonelord", description: "Bonelords' blade. Works only for Bonelords." },
  { word: "FLAWLESS PLATE OF THE PALE GRAVE RIDERS", boost: 100, bonus: { agility: 300 }, absorb: 60, kinds: ["armor"], cls: "bonelord", description: "Bonelords' armour. Works only for Bonelords." },
  { word: "WYRM SKULL BUCKLER OF THE BONELORD HOSTS", boost: 100, bonus: { poison: 300 }, kinds: ["shield"], cls: "bonelord", description: "Bonelords' shield. Works only for Bonelords." },
  // Soulbinders
  { word: "PALE STAFF OF THE UNBREAKABLE SOUL CHAIN", boost: 60, bonus: { life: 300 }, kinds: ["staff"], cls: "soulbinder", description: "Soulbinders' staff. Works only for Soulbinders." },
  { word: "GHOSTLY ROBE OF THE ANCIENT SOUL BINDERS", boost: 70, bonus: { knowledge: 40 }, kinds: ["armor"], cls: "soulbinder", description: "Soulbinders' armour. Works only for Soulbinders." },
  { word: "COLD WARD OF THE BOUND SPIRIT OF VESH", boost: 88, bonus: { mana: 266 }, kinds: ["shield"], cls: "soulbinder", description: "Soulbinders' shield. Works only for Soulbinders." },
  // Pitfighters
  { word: "ROARING IRON CLEAVER OF THE PIT CHAMPION", boost: 100, bonus: { attack: 250 }, kinds: ["weapon"], cls: "pitfighter", description: "Pitfighters' blade. Works only for Pitfighters." },
  { word: "SCARRED HIDE HARNESS OF THE PIT FIGHTER", boost: 100, bonus: { block: 30 }, kinds: ["armor"], cls: "pitfighter", description: "Pitfighters' armour. Works only for Pitfighters." },
  { word: "AXE OF BLOODY GLORY OF THE UNBEATEN PIT", boost: 80, bonus: { strength: 300 }, kinds: ["weapon"], cls: "pitfighter", description: "Pitfighters' blade. Works only for Pitfighters." },
  // Spiritcallers
  { word: "DRUM OF THE SMOKE DANCE OF SPIRITCALLERS", boost: 55, bonus: { mana: 300 }, kinds: ["staff"], cls: "spiritcaller", description: "Spiritcallers' staff. Works only for Spiritcallers." },
  { word: "THE CARVED RIB OF THE WHITE SPIRIT BEARS", boost: 66, bonus: { knowledge: 50 }, kinds: ["staff"], cls: "spiritcaller", description: "Spiritcallers' staff. Works only for Spiritcallers." },
  { word: "FEATHER CLOAK OF THE ELDEST SPIRITCALLER", boost: 75, bonus: { reflect: 30 }, kinds: ["armor"], cls: "spiritcaller", description: "Spiritcallers' armour. Works only for Spiritcallers." },
  { word: "TOTEM SHIELD OF THE BOUND BEASTS SPIRITS", boost: 77, bonus: { block: 18 }, kinds: ["shield"], cls: "spiritcaller", description: "Spiritcallers' shield. Works only for Spiritcallers." },
  // Pathfinders
  { word: "WHISPERING SKINNING KNIFE OF THE TRACKER", boost: 100, bonus: { ripper: 100, accuracy: 30 }, kinds: ["weapon"], cls: "pathfinder", description: "Pathfinders' blade. Works only for Pathfinders." },
  { word: "ASH BOW OF THE RIDERS OF WHITE UNICORNS", boost: 80, bonus: { accuracy: 50 }, kinds: ["bow"], cls: "pathfinder", description: "Pathfinders' bow. Works only for Pathfinders." },
  { word: "FLAWLESS RANGER MAIL OF THE COLDEST PATH", boost: 80, bonus: { ripper: 100, life: 300 }, absorb: 60, kinds: ["armor"], cls: "pathfinder", description: "Pathfinders' armour. Works only for Pathfinders." },
  { word: "SHIELD OF THE FEARLESS SEEKERS OF HOARDS", boost: 90, bonus: { agility: 300 }, kinds: ["shield"], cls: "pathfinder", description: "Pathfinders' shield. Works only for Pathfinders." },
  // Stormcallers
  { word: "ORB OF THUNDER SPIRITS FOR A STORMCALLER", boost: 50, bonus: { knowledge: 60, life: 300 }, kinds: ["staff"], cls: "stormcaller", description: "Stormcallers' staff. Works only for Stormcallers." },
  { word: "FLAWLESS ROBE OF THE THUNDERING CALLERS", boost: 50, bonus: { knowledge: 50, agility: 300 }, kinds: ["armor"], cls: "stormcaller", description: "Stormcallers' armour. Works only for Stormcallers." },
  { word: "SKY SHIELD OF THE LIGHTNINGS OF THESSALY", boost: 70, bonus: { mana: 333 }, kinds: ["shield"], cls: "stormcaller", description: "Stormcallers' shield. Works only for Stormcallers." },
];

export const RUNECRAFT = {
  /** Carving a rune: chance = base + Jewelcraft × perSkill − rune level × perLevel, within [min, max]. Failure loses the stone. As in the old game: the skill, at most 90%. */
  carveBase: 0,
  carvePerSkill: 1,
  carvePerLevel: 0,
  carveMin: 1,
  carveMax: 90,
  /** Jewelcraft grows after a carved rune with this chance (%), whatever the skill (as in the old game). */
  carveSkillUp: 2,
  /** Signing: chance = Enchanting × signFactor / number of runes (rounded up), at most signMax. Failure loses the runes. As in the old game: skill / runes. */
  signFactor: 1,
  signMax: 90,
  /** Tops: Enchanting goes to 2000 (as in the old game); Jewelcraft keeps the usual 300. */
  enchantingMax: 2000,
};
