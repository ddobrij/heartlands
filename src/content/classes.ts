// Six classes and twelve masteries (two per class). Our own names; the
// bonuses follow GAME_DESIGN.md. Trainers stand in the wild.

export type ClassKey = "spellweaver" | "sworn_blade" | "lightwarden" | "gravecaller" | "wildborn" | "grovekeeper";
export type MasteryKey =
  | "hexlord" | "starseer" | "nightblade" | "ironknight" | "duskwarden" | "truthseeker"
  | "bonelord" | "soulbinder" | "pitfighter" | "spiritcaller" | "pathfinder" | "stormcaller";

/** Percent changes. attack: the attack stat only; defense: the defense stat only (strength and agility stay as they are); magic: spell power. */
export type ClassBonus = { attack: number; defense: number; magic: number };

export type Trainer = { name: string; x: number; y: number };

/** Rare bonuses a mastery gives for good, as if worn (see SPECIAL in jewels). */
type Gift = Partial<Record<"accuracy" | "ripper" | "knowledge" | "block" | "reflect" | "poison", number>>;

export const CLASS_RULES = {
  /** Experience to choose a class, and gold per level. */
  classXp: 55_555,
  classGoldPerLevel: 100,
  /** Level to take a mastery (free of gold). Before it, win the trial: a boss fight without any gear. */
  masteryLevel: 100,
  /** Resetting your stats (and class) at the Unbinder: gold per level. */
  resetGoldPerLevel: 1000,
  /** Maelis's gift: until this moment (UTC) anyone can reset their stat points at the Unbinder for free; the class stays. */
  freeRespecUntil: Date.parse("2026-12-23T15:00:00Z"),
  /** Wildborn (no mastery): health comes back by itself, this many times faster than the base pace (no one else heals by itself). */
  fastHealing: 2,
};

/** The mastery trial: a boss fought without any gear at the mastery trainer. */
export const TRIAL = {
  monster: "trial_warden" as const,
  hpMin: 1200,
  hpMax: 2100,
  /** Chance (%) that the foe strikes as you step in, before your first move. */
  firstStrike: 30,
  /** Chance (%) that such a first blow is a critical hit: it kills at once. */
  firstCrit: 50,
  /** Its first blow takes this share (%) of your full health; the next one always kills. */
  blowShare: [60, 75] as const,
};

/**
 * Masteries whose trial has its own foe (same strength as the Warden) and
 * painted scenes: the foe before the fight (public/trials/<key>.webp), fallen
 * after it, and the words of the victory.
 */
export type TrialScene = {
  monster: "trial_gladiator" | "trial_shaman" | "trial_hunter" | "trial_sage" | "trial_rogue";
  /** What happens as the foe comes out (after the trainer's words). */
  intro: string;
  before: string;
  after: string;
  /** The fallen scene comes alive: glowing spots (% of the picture), dust and sparks. */
  glows: { x: number; y: number; r: number }[];
  fx: ("fog" | "embers" | "souls" | "snow" | "rain" | "fireflies" | "lightning")[];
  /** Width / height of the fallen picture. */
  ratio: number;
  glow: string;
  win: string[];
};
export const TRIAL_SCENES: Partial<Record<MasteryKey, TrialScene>> = {
  pitfighter: {
    monster: "trial_gladiator",
    intro: "The gates grind open, and Varro the Unbroken walks out onto the sand!",
    before: "/trials/pitfighter.webp",
    after: "/trials/pitfighter-down.webp",
    // The dropped helmet, the bloody blade and the light through the far arch.
    glows: [
      { x: 76, y: 62, r: 7 },
      { x: 30, y: 80, r: 8 },
      { x: 90, y: 9, r: 7 },
    ],
    fx: ["fog", "embers"],
    glow: "#fbbf24",
    ratio: 608 / 826,
    win: [
      "Varro the Unbroken staggers, drops his blade and sinks onto the sand. His helmet rolls away in the dust.",
      "For a heartbeat the stands are silent. Then the whole arena roars, and the roar is your name.",
      "«Twenty years nobody put me down,» Varro rasps, smiling through the blood. «The sand is yours now. Never stay down — that is the only rule.»",
    ],
  },
  spiritcaller: {
    monster: "trial_shaman",
    intro: "Somewhere behind the stones a drum begins to beat. Ahto the Drum-Keeper steps out of the smoke, and the spirits of the forest come with him.",
    before: "/trials/spiritcaller.webp",
    after: "/trials/spiritcaller-down.webp",
    // The drum, the embers of the fire and the totem in the smoke.
    glows: [
      { x: 69, y: 81, r: 9 },
      { x: 68, y: 53, r: 6 },
      { x: 85, y: 22, r: 7 },
    ],
    fx: ["fog", "souls", "snow"],
    glow: "#a5f3fc",
    ratio: 508 / 590,
    win: [
      "The drum falls silent. Ahto sinks down against a mossy stone, the beater slips from his fingers into the snow.",
      "The smoke of the fire stops and hangs in the air. Then, one by one, the spirits leave him — and settle around you.",
      "«So the drum has chosen,» the old man whispers, smiling with closed eyes. «Listen to them. They never lie — they only speak softly.»",
    ],
  },
  pathfinder: {
    monster: "trial_hunter",
    intro: "A twig snaps somewhere in the ferns — on purpose. Kell the Silent steps out of the rain with an arrow already on the string.",
    before: "/trials/pathfinder.webp",
    after: "/trials/pathfinder-down.webp",
    // The stream behind him, his knife in the moss and the fallen bow.
    glows: [
      { x: 42, y: 46, r: 7 },
      { x: 80, y: 71, r: 6 },
      { x: 70, y: 87, r: 7 },
    ],
    fx: ["fog", "rain", "fireflies"],
    glow: "#d9f99d",
    ratio: 742 / 986,
    win: [
      "Kell slides down against a mossy rock. His bow clatters into the ferns, the arrows scatter across the wet path.",
      "For a long moment there is only the rain and the stream. Then he laughs quietly, without opening his eyes.",
      "«Nobody has followed me this far in ten winters,» he says. «The forest will show you every trail now. Do not make it regret it.»",
    ],
  },
  stormcaller: {
    monster: "trial_sage",
    intro: "Thunder rolls over the forest outside the tower window. Old Corwen closes his book, takes up his staff, and the candle flames bend towards you.",
    before: "/trials/stormcaller.webp",
    after: "/trials/stormcaller-down.webp",
    // The two candlesticks, the fire basket and the storm light in the window.
    glows: [
      { x: 20, y: 45, r: 6 },
      { x: 81, y: 42, r: 6 },
      { x: 93, y: 72, r: 6 },
      { x: 8, y: 30, r: 8 },
    ],
    fx: ["lightning", "embers"],
    glow: "#fde68a",
    ratio: 612 / 826,
    win: [
      "The staff slips from Corwen's hand and rolls across the floor. The old man sinks down among his scattered pages.",
      "Lightning flashes in the window — and for a moment it lights only you. The candles stand straight again.",
      "«Thessaly was the last to do that,» he murmurs, smoothing a crumpled page. «Go to her. The storm listens to you now — so speak carefully.»",
    ],
  },
  nightblade: {
    monster: "trial_rogue",
    intro: "Rain hisses on the castle roofs. A shadow drops from the battlements without a sound — Vesper the Unseen, a knife in each hand.",
    before: "/trials/nightblade.webp",
    after: "/trials/nightblade-down.webp",
    // His dropped knife, the blades by the wall and the lit chapel window.
    glows: [
      { x: 30, y: 86, r: 7 },
      { x: 88, y: 86, r: 6 },
      { x: 70, y: 43, r: 6 },
    ],
    fx: ["fog", "rain"],
    glow: "#cbd5e1",
    ratio: 712 / 984,
    win: [
      "Vesper sinks down against the wet parapet. His knives ring on the stones and slide away into the rain.",
      "He pulls down the mask. Under it is a tired face with a fresh cut across the cheek — and, for the first time, a smile.",
      "«Nobody has ever seen me fall,» he says. «Go to the Masked One. From now on the shadows will hide you too.»",
    ],
  },
};
export const trialMonster = (mastery: MasteryKey) => TRIAL_SCENES[mastery]?.monster ?? TRIAL.monster;

/** The Unbinder: resets stats and class. */
export const UNBINDER: Trainer = { name: "Maelis the Unbinder", x: 20, y: 10 };

export const CLASSES: Record<ClassKey, { name: string; bonus: ClassBonus; perk?: string; trainer: Trainer; description: string; masteries: [MasteryKey, MasteryKey] }> = {
  spellweaver: {
    name: "Spellweaver", bonus: { attack: -20, defense: 0, magic: 20 }, description: "Bends the world with words of power.",
    trainer: { name: "Orsen the Spellweaver", x: 25, y: 44 }, masteries: ["hexlord", "starseer"],
  },
  sworn_blade: {
    name: "Sworn Blade", bonus: { attack: 20, defense: 0, magic: -20 }, description: "Lives and dies by the sword.",
    trainer: { name: "Captain Varek", x: 39, y: -53 }, masteries: ["nightblade", "ironknight"],
  },
  lightwarden: {
    name: "Lightwarden", bonus: { attack: 0, defense: 20, magic: -20 }, description: "A shield for the weak, a light in the dark.",
    trainer: { name: "Brother Aldric", x: 66, y: 6 }, masteries: ["duskwarden", "truthseeker"],
  },
  gravecaller: {
    name: "Gravecaller", bonus: { attack: 0, defense: -20, magic: 20 }, perk: "mana comes back by itself (no other class gets it)", description: "Speaks with the dead, and they answer.",
    trainer: { name: "Malgrim of the Barrows", x: 60, y: -44 }, masteries: ["bonelord", "soulbinder"],
  },
  wildborn: {
    name: "Wildborn", bonus: { attack: 20, defense: -20, magic: 0 }, perk: "health comes back by itself (no other class heals by itself)", description: "Raised by storms and wolves.",
    trainer: { name: "Hrolf Ironhide", x: -56, y: 50 }, masteries: ["pitfighter", "spiritcaller"],
  },
  grovekeeper: {
    name: "Grovekeeper", bonus: { attack: -20, defense: 20, magic: 0 }, description: "Keeper of the old woods and its beasts.",
    trainer: { name: "Elowen Greenbough", x: -46, y: 4 }, masteries: ["pathfinder", "stormcaller"],
  },
};

export const MASTERIES: Record<MasteryKey, { name: string; from: ClassKey; bonus: ClassBonus; tame?: number; perk?: string; gift?: Gift; trainer: Trainer; description: string }> = {
  hexlord: { name: "Hexlord", from: "spellweaver", bonus: { attack: 0, defense: -40, magic: 40 }, trainer: { name: "The Hex Queen", x: -188, y: 161 }, description: "Curses that eat through any armour." },
  starseer: { name: "Starseer", from: "spellweaver", bonus: { attack: -40, defense: 0, magic: 40 }, trainer: { name: "Old Sabeth the Stargazer", x: 153, y: 147 }, description: "Reads fate in the sky and rewrites it." },
  nightblade: { name: "Nightblade", from: "sworn_blade", bonus: { attack: 40, defense: -20, magic: -20 }, perk: "a blade in each hand: a second weapon instead of a shield", trainer: { name: "The Masked One", x: -214, y: 14 }, description: "Strikes from the shadows, twice." },
  ironknight: { name: "Ironknight", from: "sworn_blade", bonus: { attack: 20, defense: 20, magic: -40 }, trainer: { name: "Sir Gareth Steelhand", x: -221, y: -69 }, description: "A wall of steel that hits back." },
  duskwarden: { name: "Duskwarden", from: "lightwarden", bonus: { attack: -10, defense: 40, magic: -30 }, trainer: { name: "Dame Ysolde", x: 198, y: -15 }, description: "Guards the border between light and night." },
  truthseeker: { name: "Truthseeker", from: "lightwarden", bonus: { attack: -20, defense: -20, magic: 60 }, trainer: { name: "High Judge Corvane", x: 204, y: -203 }, description: "Burns lies away with holy fire." },
  bonelord: { name: "Bonelord", from: "gravecaller", bonus: { attack: 30, defense: -20, magic: -10 }, trainer: { name: "The Pale Rider", x: -179, y: 123 }, description: "A dead knight's strength in living arms." },
  soulbinder: { name: "Soulbinder", from: "gravecaller", bonus: { attack: -30, defense: -10, magic: 40 }, trainer: { name: "Vesh the Soulbinder", x: -189, y: 216 }, description: "Chains souls and spends them like coins." },
  pitfighter: { name: "Pitfighter", from: "wildborn", bonus: { attack: 40, defense: -10, magic: -30 }, perk: "a blade in each hand: a second weapon instead of a shield", trainer: { name: "Brakka the Unbeaten", x: 168, y: 188 }, description: "The crowd's favourite. Never stays down." },
  spiritcaller: { name: "Spiritcaller", from: "wildborn", bonus: { attack: -10, defense: -30, magic: 40 }, tame: 2, perk: "tames beasts twice as well", trainer: { name: "Grandmother Ulla", x: 235, y: -126 }, description: "Drums, smoke and the voices of beasts." },
  pathfinder: { name: "Pathfinder", from: "grovekeeper", bonus: { attack: -20, defense: 30, magic: -10 }, tame: 3, gift: { accuracy: 25, ripper: 100 }, perk: "tames beasts three times as well, Accuracy +25 and Ripper +100 for good", trainer: { name: "Rhun the Tracker", x: -160, y: -150 }, description: "No trail is too cold, no beast too wild." },
  stormcaller: { name: "Stormcaller", from: "grovekeeper", bonus: { attack: -20, defense: -20, magic: 40 }, trainer: { name: "Thessaly Stormborn", x: 5, y: -210 }, description: "Calls lightning down on those who wrong the woods." },
};

export const isClassKey = (v: unknown): v is ClassKey => typeof v === "string" && Object.hasOwn(CLASSES, v);
export const isMasteryKey = (v: unknown): v is MasteryKey => typeof v === "string" && Object.hasOwn(MASTERIES, v);

/** Who stands on this tile: a class trainer, a mastery trainer or the Unbinder. */
export function classTrainerAt(x: number, y: number): { kind: "class"; key: ClassKey } | { kind: "mastery"; key: MasteryKey } | { kind: "unbinder" } | null {
  if (UNBINDER.x === x && UNBINDER.y === y) return { kind: "unbinder" };
  for (const k of Object.keys(CLASSES) as ClassKey[]) if (CLASSES[k].trainer.x === x && CLASSES[k].trainer.y === y) return { kind: "class", key: k };
  for (const k of Object.keys(MASTERIES) as MasteryKey[]) if (MASTERIES[k].trainer.x === x && MASTERIES[k].trainer.y === y) return { kind: "mastery", key: k };
  return null;
}

/** The bonus a hero has: the mastery's if any, else the class's, else none. */
export function classBonus(heroClass: string | null, mastery: string | null): ClassBonus {
  if (isMasteryKey(mastery)) return MASTERIES[mastery].bonus;
  if (isClassKey(heroClass)) return CLASSES[heroClass].bonus;
  return { attack: 0, defense: 0, magic: 0 };
}

/** Title shown next to the name. */
export function classTitle(heroClass: string | null, mastery: string | null) {
  if (isMasteryKey(mastery)) return MASTERIES[mastery].name;
  if (isClassKey(heroClass)) return CLASSES[heroClass].name;
  return "Commoner";
}

/** Rare bonuses the mastery gives for good. */
export function masteryGift(mastery: string | null | undefined): Gift {
  return isMasteryKey(mastery) ? (MASTERIES[mastery].gift ?? {}) : {};
}

export function tameFactor(mastery: string | null) {
  return isMasteryKey(mastery) ? (MASTERIES[mastery].tame ?? 1) : 1;
}

/** Health comes back by itself only for a Wildborn without a mastery; others 0 (only a Regeneration aura heals them). */
export function healFactor(heroClass: string | null, mastery: string | null = null) {
  return heroClass === "wildborn" && !mastery ? CLASS_RULES.fastHealing : 0;
}

export function bonusLine(b: ClassBonus) {
  const part = (n: number, label: string) => (n ? `${n > 0 ? "+" : "−"}${Math.abs(n)}% ${label}` : null);
  return [part(b.attack, "attack"), part(b.defense, "defense"), part(b.magic, "magic power")].filter(Boolean).join(", ");
}

/** Pitfighters and Nightblades may wear a second weapon instead of a shield: it adds this share (%) of its power to Attack; its runes, gems and poison work in full. */
export const DUAL_WIELD = { masteries: ["pitfighter", "nightblade"] as string[], share: 50 };
export const dualWields = (mastery: string | null | undefined) => !!mastery && DUAL_WIELD.masteries.includes(mastery);

/** Fighting stats after the class bonus: attack% on attack only, defense% on defense only (owner's word: strength and agility
 * stay as they are, so a class's bonus no longer moves hit chance, misses or crits). */
export function withClass<T extends { attack: number; defense: number }>(f: T, b: ClassBonus): T {
  return { ...f, attack: Math.round(f.attack * (1 + b.attack / 100)), defense: Math.round(f.defense * (1 + b.defense / 100)) };
}

/** The hero's mark on the mini map: one sign per class (a mastery has its own, below). */
export const CLASS_MARK: Record<ClassKey, string> = {
  spellweaver: "✧", // a star of power
  sworn_blade: "†", // a sword
  lightwarden: "✚", // a holy cross
  gravecaller: "☠\uFE0E", // a skull
  wildborn: "Ψ", // claws and horns
  grovekeeper: "❦", // a leaf
};
/** Each mastery has its own sign. */
export const MASTERY_MARK: Record<MasteryKey, string> = {
  hexlord: "⛧", // an upturned star: curses
  starseer: "☾", // the moon and stars
  nightblade: "‡", // two blades
  ironknight: "♞", // a knight
  duskwarden: "☯\uFE0E", // light and night
  truthseeker: "☀\uFE0E", // holy fire
  bonelord: "♰", // a dead knight's cross
  soulbinder: "⚰\uFE0E", // a coffin
  pitfighter: "ж", // crossed fists
  spiritcaller: "ᛟ", // a rune of the spirits
  pathfinder: "➶", // an arrow
  stormcaller: "ϟ", // lightning
};
export const heroMark = (heroClass: string | null, mastery: string | null = null) =>
  mastery && mastery in MASTERY_MARK ? MASTERY_MARK[mastery as MasteryKey] : heroClass && heroClass in CLASS_MARK ? CLASS_MARK[heroClass as ClassKey] : "@";

/** Is Maelis's free stat reset still on? */
export const freeRespecOn = (now = Date.now()) => now < CLASS_RULES.freeRespecUntil;
