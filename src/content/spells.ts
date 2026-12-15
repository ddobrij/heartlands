// Spells and battle strikes. Our own names and numbers.
// damage / heal / drain: power × spell power; drain heals you for half.
// stun: the monster falls asleep (chance %) and does not strike until it wakes (wake % after each of your turns). strike: a melee blow with
// +bonus% attack that costs stamina instead of mana.

import { CLASSES, MASTERIES, isClassKey, isMasteryKey, type ClassKey, type MasteryKey } from "./classes";

export type SpellKind = "damage" | "heal" | "drain" | "stun" | "dream" | "circle" | "strike" | "laststand" | "mirror" | "aura" | "form" | "summon" | "door";

/** What an aura gives while it lasts. Percent for attack, defense, xp, gold (from mines), magic; points for ripper, block, reflect. */
export type AuraEffect = { attack?: number; defense?: number; xp?: number; gold?: number; magic?: number; ripper?: number; block?: number; reflect?: number; regen?: number };
export type SpellDef = {
  name: string;
  kind: SpellKind;
  /** Sleep spells: the monster's chance (%) to wake after each of your turns. */
  wake?: number;
  /** damage / heal / drain: base power; stun: chance %; strike: +% attack; laststand / mirror: turns. */
  power: number;
  /** Power against other heroes, if it differs. */
  pvp?: number;
  /** Strikes: heal this % of the damage dealt. */
  leech?: number;
  /** Mana (or stamina for strikes). */
  cost: number;
  level: number;
  /** Who can cast it: everyone, a class line or one mastery. */
  for: "all" | ClassKey | MasteryKey;
  description: string;
  /** Learned from a scroll, not from a trainer. */
  scroll?: boolean;
  /** Auras: what they give, and for how many minutes. */
  aura?: AuraEffect;
  minutes?: number;
  /** Forms: extra attack (%) until the fight ends; power is the health healed (% of max). */
  formAttack?: number;
  /** Summons: the creature's name and its share (%) of your attack; power is how many rounds it stays. */
  creature?: string;
  share?: number;
  /** Also known without a scroll by these class lines and masteries. */
  classes?: (ClassKey | MasteryKey)[];
  /** Known only before a mastery is taken (the mastery brings its own). */
  baseOnly?: boolean;
};

export const SPELL_RULES = {
  /** Spell power = (1 + energy / energyDivisor) × (1 + class magic % / 100). */
  energyDivisor: 20,
  /** Damage and healing roll between 90% and 110%. */
  spread: 10,
  /** Mana comes back: 1 point every N seconds (Gravecaller line twice as fast). */
  manaRegenSeconds: 24,
  /** A sleeping monster's chance (%) to wake after each turn, when the spell does not say. */
  wake: 67,
  fastMana: 2,
  /** Mirror: % of spell damage bounced back in duels; % of monster blows bounced back. */
  mirrorDuel: 30,
  mirrorMonster: 20,
  /** Drain spells heal you for this share (%) of the damage. */
  drainShare: 20,
  /** A wild monster drops a scroll this often (%), more with Ripper; the scroll's level is at most the monster's + scrollLevelGap. */
  scrollChance: 2,
  scrollLevelGap: 10,
  /** Deep Sleep on the map: the hero sleeps at most this long (s), and may be put to sleep again only after this many minutes. */
  dreamSeconds: 60,
  dreamCooldownMinutes: 10,
  /** A Soulbinder's drain heals only this share (%) of the damage dealt to other heroes. */
  soulbinderPvpDrain: 10,
  /** Circle of Ancestors: heals each clanmate on the place this share (%) of their full health, at random in [min, max]; once per cooldown. */
  circleMin: 20,
  circleMax: 50,
  circleCooldownSeconds: 120,
  /** Clanmates count as "here" if they acted on the place this recently. */
  circleRecentMinutes: 5,
};

const S = (name: string, kind: SpellKind, power: number, cost: number, level: number, who: SpellDef["for"], description: string): SpellDef => ({ name, kind, power, cost, level, for: who, description });

export const SPELLS = {
  spark: S("Spark", "damage", 10, 8, 1, "all", "A crackle of raw magic."),
  mend: S("Mend", "heal", 12, 10, 1, "all", "Closes small wounds."),
  ember: S("Ember", "damage", 18, 15, 10, "all", "A handful of fire."),
  mirror: S("Mirror", "mirror", 3, 60, 35, "all", "A shimmer of glass. Magic bounces back."),

  firebolt: S("Firebolt", "damage", 30, 25, 25, "spellweaver", "A bolt of white fire."),
  slumber: { ...S("Slumber", "stun", 70, 20, 30, "spellweaver", "Eyes grow heavy..."), wake: 67 },
  frost_lance: S("Frost Lance", "damage", 42, 36, 38, "spellweaver", "A spear of ice from nowhere."),

  leaping_strike: S("Leaping Strike", "strike", 30, 8, 25, "sworn_blade", "Jump and strike from above."),
  second_wind: S("Second Wind", "heal", 15, 15, 30, "sworn_blade", "Breathe deep, fight on."),
  cleave: S("Cleave", "strike", 55, 14, 38, "sworn_blade", "A blow that splits shields."),

  holy_light: S("Holy Light", "heal", 25, 20, 25, "lightwarden", "Warm light knits flesh."),
  shield_bash: S("Shield Bash", "strike", 35, 10, 30, "lightwarden", "Steel to the face."),
  smite: S("Smite", "damage", 32, 28, 38, "lightwarden", "Judgement from above."),

  leech: S("Leech", "drain", 22, 22, 25, "gravecaller", "Drink a little of their life."),
  dread: { ...S("Dread", "stun", 60, 20, 30, "gravecaller", "Fear freezes the limbs."), wake: 67 },
  soul_rot: S("Soul Rot", "drain", 30, 36, 38, "gravecaller", "Their soul withers, yours grows."),

  savage_blow: S("Savage Blow", "strike", 40, 10, 25, "wildborn", "All your weight behind it."),
  ancestors_call: S("Ancestor's Call", "heal", 20, 15, 30, "wildborn", "The old ones lend you strength."),
  berserker_leap: S("Berserker Leap", "strike", 65, 16, 38, "wildborn", "No thought, only fury."),

  thorn_lash: S("Thorn Lash", "damage", 26, 20, 25, "grovekeeper", "A whip of thorny vines."),
  natures_touch: S("Nature's Touch", "heal", 25, 18, 30, "grovekeeper", "Moss and sap close the wound."),
  hailstorm: S("Hailstorm", "damage", 40, 34, 38, "grovekeeper", "Ice the size of eggs."),

  hellfire: S("Hellfire", "damage", 72, 60, 49, "hexlord", "Fire from below that burns the soul."),
  mind_chains: { ...S("Mind Chains", "stun", 85, 30, 52, "hexlord", "Their will is yours."), wake: 40 },
  starfall: S("Starfall", "damage", 78, 65, 49, "starseer", "The sky falls on one head."),
  radiance: S("Radiance", "heal", 45, 30, 52, "starseer", "Starlight washes the pain away."),
  twin_fangs: S("Twin Fangs", "strike", 95, 20, 49, "nightblade", "Two blades, one heartbeat."),
  shadow_strike: S("Shadow Strike", "strike", 130, 30, 52, "nightblade", "From nowhere, into the heart."),
  night_feast: { ...S("Night Feast", "strike", 90, 24, 55, "nightblade", "The shadows drink with you."), leech: 30 },
  crushing_blow: S("Crushing Blow", "strike", 85, 18, 49, "ironknight", "Armour bends like tin."),
  rally: S("Rally", "heal", 35, 25, 52, "ironknight", "Stand up. The fight is not over."),
  judgement: S("Judgement", "strike", 75, 16, 49, "duskwarden", "The verdict is steel."),
  dawn_prayer: S("Dawn Prayer", "heal", 50, 30, 52, "duskwarden", "The first light of morning."),
  dusk_toll: { ...S("Dusk Toll", "strike", 60, 20, 55, "duskwarden", "Night takes its toll, and you take its strength."), leech: 25 },
  holy_fire: S("Holy Fire", "damage", 85, 70, 49, "truthseeker", "Lies burn brightest."),
  verdict: { ...S("Verdict", "stun", 80, 30, 52, "truthseeker", "Kneel."), wake: 40 },
  death_strike: S("Death Strike", "strike", 95, 20, 49, "bonelord", "A dead knight's blow."),
  blood_pact: S("Blood Pact", "drain", 30, 38, 52, "bonelord", "Their blood, your strength."),
  grave_bite: { ...S("Grave Bite", "strike", 80, 24, 55, "bonelord", "A dead knight's hunger."), leech: 30 },
  soul_harvest: S("Soul Harvest", "drain", 72, 65, 49, "soulbinder", "Reap what lives."),
  grave_chill: S("Grave Chill", "damage", 78, 65, 52, "soulbinder", "The cold of the tomb."),
  crowd_pleaser: S("Crowd Pleaser", "strike", 110, 22, 49, "pitfighter", "The crowd roars."),
  stunning_roar: { ...S("Stunning Roar", "stun", 70, 25, 52, "pitfighter", "A roar that freezes blood."), wake: 40 },
  last_stand: S("Last Stand", "laststand", 2, 35, 55, "pitfighter", "The crowd chants your name. You will not fall."),
  spirit_wolves: S("Spirit Wolves", "damage", 72, 60, 49, "spiritcaller", "Ghostly wolves tear at the foe."),
  healing_totem: S("Healing Totem", "heal", 45, 30, 52, "spiritcaller", "Drums and smoke and new strength."),
  hunters_mark: S("Hunter's Mark", "strike", 85, 18, 49, "pathfinder", "Right where it hurts."),
  wild_mend: S("Wild Mend", "heal", 40, 28, 52, "pathfinder", "Herbs from the forest floor."),
  thunderclap: S("Thunderclap", "damage", 85, 70, 49, "stormcaller", "Lightning answers your call."),
  eye_of_the_storm: { ...S("Eye of the Storm", "stun", 75, 30, 52, "stormcaller", "Everything stops."), wake: 40 },

  // High-level spells: a second at 120 and a great one at 250.
  black_sun: S("Black Sun", "damage", 115, 95, 120, "hexlord", "The sun goes out over one head."),
  abyss_fire: S("Abyss Fire", "damage", 170, 140, 250, "hexlord", "Fire from the bottom of the world."),
  comet: S("Comet", "damage", 120, 100, 120, "starseer", "A star falls where you point."),
  sky_collapse: S("Sky Collapse", "damage", 175, 145, 250, "starseer", "The whole sky comes down."),
  sentence: S("Sentence", "damage", 125, 105, 120, "truthseeker", "The court has spoken."),
  last_judgement: S("Last Judgement", "damage", 180, 150, 250, "truthseeker", "No appeal."),
  soul_feast: { ...S("Soul Feast", "drain", 110, 100, 120, "soulbinder", "A soul, eaten whole."), pvp: 55 },
  grave_breath: { ...S("Grave Breath", "drain", 160, 145, 250, "soulbinder", "The tomb breathes, and life flows to you."), pvp: 120 },
  ancestral_storm: S("Ancestral Storm", "damage", 115, 95, 120, "spiritcaller", "Every ancestor strikes at once."),
  death_rite: S("Death Rite", "damage", 170, 140, 250, "spiritcaller", "The drums stop. So does the foe."),
  ancestor_circle: S("Circle of Ancestors", "circle", 0, 120, 120, "spiritcaller", "The drums call the ancestors to mend the whole clan."),
  ball_lightning: S("Ball Lightning", "damage", 125, 105, 120, "stormcaller", "A ball of living lightning."),
  ashstorm: S("Ashstorm", "damage", 180, 150, 250, "stormcaller", "Nothing is left but ash."),
  deep_sleep: S("Deep Sleep", "dream", 67, 100, 250, "stormcaller", "A sleep so deep that only a blow wakes them."),

  // Class auras: more experience from monsters, each class its own.
  arcane_insight: { ...S("Arcane Insight", "aura", 0, 40, 1, "spellweaver", "Every foe is a lesson in the Art."), aura: { xp: 100 }, minutes: 30, baseOnly: true },
  starlit_wisdom: { ...S("Starlit Wisdom", "aura", 0, 40, 1, "starseer", "The stars show what each fight teaches."), aura: { xp: 100 }, minutes: 30 },
  hex_of_knowing: { ...S("Hex of Knowing", "aura", 0, 40, 1, "hexlord", "A curse that steals the secrets of the dying."), aura: { xp: 88 }, minutes: 30 },
  ancestral_drums: { ...S("Ancestral Drums", "aura", 0, 40, 1, "spiritcaller", "The ancestors drum and remember every hunt."), aura: { xp: 120 }, minutes: 30 },
  grave_lessons: { ...S("Grave Lessons", "aura", 0, 40, 1, "bonelord", "The dead teach the living how to kill."), aura: { xp: 50 }, minutes: 30 },
  trail_lore: { ...S("Trail Lore", "aura", 0, 40, 1, "pathfinder", "Every track tells a story."), aura: { xp: 44 }, minutes: 30 },

  // Scrolls: found on wild monsters, read once to learn for good.
  war_school: { ...S("War School", "aura", 0, 40, 10, "all", "Every fight teaches you more."), scroll: true, aura: { xp: 50 }, minutes: 30 },
  greed: { ...S("Greed", "aura", 0, 50, 15, "all", "Coins seem to find your purse."), scroll: true, aura: { gold: 100 }, minutes: 30 },
  regeneration: { ...S("Regeneration", "aura", 0, 30, 15, "all", "Wounds close while you walk."), scroll: true, aura: { regen: 3 }, minutes: 20 },
  hunter: { ...S("Hunter", "aura", 0, 60, 25, "all", "You know where the good parts are."), scroll: true, aura: { ripper: 60 }, minutes: 30 },
  war_totem: { ...S("War Totem", "aura", 0, 70, 30, "all", "A painted pole hums with battle."), scroll: true, aura: { attack: 15, defense: 15 }, minutes: 15 },
  thorns: { ...S("Thorns", "aura", 0, 70, 35, "all", "Whoever strikes you bleeds."), scroll: true, aura: { reflect: 20 }, minutes: 15 },
  wisdom: { ...S("Wisdom", "aura", 0, 80, 40, "all", "Old words come easily."), scroll: true, aura: { magic: 20 }, minutes: 15 },
  guardian: { ...S("Guardian", "aura", 0, 90, 45, "all", "A quiet shape stands at your shoulder."), scroll: true, aura: { block: 15, defense: 10 }, minutes: 15 },
  berserker_form: { ...S("Berserker Form", "form", 25, 60, 20, "all", "Your blood runs hot."), scroll: true, formAttack: 15 },
  beast_form: { ...S("Beast Form", "form", 40, 100, 40, "all", "Claws, fur and a hunter's heart."), scroll: true, formAttack: 25 },
  storm_lord_form: { ...S("Storm Lord Form", "form", 60, 150, 60, "all", "Lightning wears your face."), scroll: true, formAttack: 35 },
  door: {
    ...S("Door", "door", 0, 30, 15, "all", "Leave a door where you stand, walk anywhere, and step back through it."),
    scroll: true,
    classes: ["spellweaver", "gravecaller", "grovekeeper", "truthseeker", "pitfighter", "spiritcaller"],
  },
  summon_wolf: { ...S("Summon Wolf", "summon", 5, 50, 25, "all", "A spirit wolf runs out of the mist."), scroll: true, creature: "Spirit Wolf", share: 35 },
  summon_golem: { ...S("Summon Golem", "summon", 6, 90, 45, "all", "Stones stand up and walk."), scroll: true, creature: "Stone Golem", share: 45 },
  summon_shade: { ...S("Summon Shade", "summon", 7, 130, 60, "all", "Your shadow steps off the ground."), scroll: true, creature: "Shade", share: 55 },
} satisfies Record<string, SpellDef>;

export type SpellKey = keyof typeof SPELLS;
export const isSpellKey = (v: unknown): v is SpellKey => typeof v === "string" && Object.hasOwn(SPELLS, v);

/** Spells this hero knows: common ones, their class line's and their mastery's, by level, and scrolls they read. */
/** Spells from scrolls: how many the spellbook holds, and what forgetting one costs (gold × level). */
export const SCROLL_RULES = { slots: 5, forgetGoldPerLevel: 100 };

export function knownSpells(c: { level: number; heroClass: string | null; mastery: string | null; scrolls?: string[] }): SpellKey[] {
  return (Object.keys(SPELLS) as SpellKey[]).filter((k) => {
    const s: SpellDef = SPELLS[k];
    if (c.level < s.level) return false;
    if (s.classes?.some((w) => w === c.heroClass || w === c.mastery)) return true;
    if (s.scroll) return c.scrolls?.includes(k) ?? false;
    if (s.for === "all") return true;
    if (s.baseOnly && c.mastery) return false;
    if (isClassKey(s.for)) return c.heroClass === s.for;
    return c.mastery === s.for;
  });
}

/** Spell power for this hero (×). */
export function spellPower(energy: number, magicPercent: number) {
  return (1 + energy / SPELL_RULES.energyDivisor) * (1 + magicPercent / 100);
}

/** Scroll spells, and the scroll item that teaches each one. */
export const SCROLL_SPELLS = (Object.keys(SPELLS) as SpellKey[]).filter((k) => (SPELLS[k] as SpellDef).scroll);
export const scrollItem = (k: SpellKey) => `scroll_${k}`;
export const scrollSpell = (item: string): SpellKey | null => {
  const k = item.startsWith("scroll_") ? item.slice(7) : "";
  return isSpellKey(k) && (SPELLS[k] as SpellDef).scroll ? k : null;
};

/** Duels cannot use auras, forms and summons. */
export const duelSpell = (s: SpellDef) => s.kind !== "aura" && s.kind !== "form" && s.kind !== "summon" && s.kind !== "door" && s.kind !== "circle";

export function auraText(a: AuraEffect) {
  const parts = [
    a.attack ? `attack +${a.attack}%` : "",
    a.defense ? `defense +${a.defense}%` : "",
    a.xp ? `experience +${a.xp}%` : "",
    a.gold ? `gold from mines +${a.gold}%` : "",
    a.magic ? `magic power +${a.magic}%` : "",
    a.ripper ? `Ripper +${a.ripper}` : "",
    a.block ? `Block +${a.block}%` : "",
    a.reflect ? `Reflect +${a.reflect}%` : "",
    a.regen ? `health comes back ${a.regen}× faster` : "",
  ];
  return parts.filter(Boolean).join(", ");
}

export function spellText(s: SpellDef) {
  if (s.kind === "aura") return `${auraText(s.aura ?? {})} for ${s.minutes} min, ${s.cost} mana`;
  if (s.kind === "door") return `first cast opens a door where you stand; the next one, from anywhere, takes you back to it, ${s.cost} mana`;
  if (s.kind === "form") return `heals ${s.power}% of your health, attack +${s.formAttack}% until the fight ends, ${s.cost} mana`;
  if (s.kind === "summon") return `a ${s.creature} fights beside you for ${s.power} rounds (${s.share}% of your attack), ${s.cost} mana`;
  if (s.kind === "strike") return `+${s.power}% attack${s.leech ? `, heals ${s.leech}% of the damage` : ""}, ${s.cost} stamina`;
  if (s.kind === "laststand") return `for ${s.power} turns your health cannot drop below 1, ${s.cost} stamina`;
  if (s.kind === "mirror") return `for ${s.power} turns bounces back ${SPELL_RULES.mirrorDuel}% of spells in duels (${SPELL_RULES.mirrorMonster}% of monster blows), ${s.cost} mana`;
  if (s.kind === "circle")
    return `heals you and every clanmate on this place ${SPELL_RULES.circleMin}–${SPELL_RULES.circleMax}% of their full health (not in a fight), once every ${SPELL_RULES.circleCooldownSeconds / 60} min, ${s.cost} mana`;
  if (s.kind === "dream")
    return `${s.power}% chance another hero falls asleep: in a duel (once, when you are below half health) you heal fully and wake them with a weapon blow; on the map they sleep up to ${SPELL_RULES.dreamSeconds} s, until you strike them with a weapon or leave. ${s.cost} mana`;
  if (s.kind === "stun") return `${s.power}% chance a monster falls asleep and does not strike until it wakes (${s.wake ?? SPELL_RULES.wake}% a turn), ${s.cost} mana`;
  const what = s.kind === "heal" ? "healing" : s.kind === "drain" ? `drain (heals ${SPELL_RULES.drainShare}%)` : "damage";
  return `${s.power} ${what}${s.pvp ? ` (${s.pvp} against heroes)` : ""}, ${s.cost} mana`;
}

/** Who teaches it (for the book). */
export function spellSchool(s: SpellDef) {
  if (s.scroll) return "Scroll";
  if (s.for === "all") return "Everyone";
  if (isClassKey(s.for)) return CLASSES[s.for].name;
  if (isMasteryKey(s.for)) return MASTERIES[s.for].name;
  return "";
}

/** Strikes and Last Stand cost stamina; everything else mana. */
export const paysStamina = (s: SpellDef) => s.kind === "strike" || s.kind === "laststand";

export function manaFactor(heroClass: string | null) {
  return heroClass === "gravecaller" ? SPELL_RULES.fastMana : 1;
}
