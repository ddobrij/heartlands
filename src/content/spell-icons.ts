// The picture of every spell in the spellbook, and the part of the book it stands in.
// The colour is the spell's element: fire is orange, ice is pale blue, healing is green.

import type { IconRef } from "./icons";
import type { SpellDef, SpellKey } from "./spells";

const at = (name: string, tint: string): IconRef => ({ name, tint });

export const SPELL_ICON: Record<SpellKey, IconRef> = {
  spark: at("ph-sparkle", "text-amber-300"),
  mend: at("ph-hand-heart", "text-emerald-300"),
  ember: at("ph-fire", "text-orange-400"),
  mirror: at("hand-mirror", "text-sky-200"),

  firebolt: at("ph-fire-simple", "text-orange-300"),
  slumber: at("ph-moon-stars", "text-indigo-300"),
  frost_lance: at("ph-snowflake", "text-cyan-300"),
  leaping_strike: at("sprint", "text-amber-300"),
  second_wind: at("ph-wind", "text-emerald-300"),
  cleave: at("wood-axe", "text-red-300"),
  holy_light: at("ph-sun", "text-emerald-300"),
  shield_bash: at("checked-shield", "text-sky-300"),
  smite: at("ph-lightning", "text-amber-300"),
  leech: at("ph-drop", "text-red-400"),
  dread: at("ph-eye", "text-violet-300"),
  soul_rot: at("poison-bottle", "text-lime-400"),
  savage_blow: at("ph-hand-fist", "text-orange-300"),
  ancestors_call: at("ph-campfire", "text-emerald-300"),
  berserker_leap: at("sword-clash", "text-red-400"),
  thorn_lash: at("thorn-whip", "text-lime-400"),
  natures_touch: at("ph-leaf", "text-emerald-300"),
  hailstorm: at("ph-cloud-snow", "text-cyan-300"),

  hellfire: at("daemon-skull", "text-red-400"),
  mind_chains: at("ph-link", "text-violet-300"),
  starfall: at("ph-shooting-star", "text-sky-200"),
  radiance: at("ph-star-four", "text-emerald-300"),
  twin_fangs: at("crossed-swords", "text-zinc-200"),
  shadow_strike: at("ph-knife", "text-violet-300"),
  night_feast: at("worm-mouth", "text-red-400"),
  crushing_blow: at("ph-hammer", "text-orange-300"),
  rally: at("knight-banner", "text-emerald-300"),
  judgement: at("ph-gavel", "text-amber-300"),
  dawn_prayer: at("ph-sun-horizon", "text-emerald-300"),
  dusk_toll: at("ph-bell", "text-violet-300"),
  holy_fire: at("ph-flame", "text-amber-300"),
  verdict: at("scales", "text-violet-300"),
  death_strike: at("broadsword", "text-zinc-200"),
  blood_pact: at("ph-drop-half", "text-red-400"),
  grave_bite: at("ph-tooth", "text-lime-300"),
  soul_harvest: at("sickle", "text-violet-300"),
  grave_chill: at("ph-snowflake", "text-cyan-300"),
  crowd_pleaser: at("ph-crown", "text-amber-300"),
  stunning_roar: at("minotaur", "text-violet-300"),
  last_stand: at("tower-flag", "text-red-400"),
  spirit_wolves: at("wolf-howl", "text-sky-200"),
  healing_totem: at("tree-face", "text-emerald-300"),
  hunters_mark: at("ph-crosshair", "text-red-400"),
  wild_mend: at("herbs-bundle", "text-emerald-300"),
  thunderclap: at("ph-cloud-lightning", "text-amber-300"),
  eye_of_the_storm: at("ph-hurricane", "text-violet-300"),

  black_sun: at("ph-sun-dim", "text-violet-300"),
  abyss_fire: at("dragon-breath", "text-orange-400"),
  comet: at("ph-meteor", "text-orange-300"),
  sky_collapse: at("magic-swirl", "text-indigo-300"),
  sentence: at("scroll-unfurled", "text-amber-200"),
  last_judgement: at("ph-gavel", "text-red-400"),
  soul_feast: at("crowned-skull", "text-violet-300"),
  grave_breath: at("skull-staff", "text-lime-300"),
  ancestral_storm: at("ph-tornado", "text-sky-300"),
  death_rite: at("death-skull", "text-red-400"),
  ball_lightning: at("ph-atom", "text-sky-300"),
  ashstorm: at("ph-cloud-fog", "text-orange-300"),

  starlit_mantle: at("cape", "text-indigo-300"),
  heart_of_the_storm: at("hearts", "text-sky-300"),
  borrowed_souls: at("ghost", "text-sky-200"),
  bear_spirit: at("bear-head", "text-amber-300"),
  armour_of_faith: at("breastplate", "text-amber-300"),
  hide_of_hexes: at("animal-hide", "text-violet-300"),
  blood_of_the_arena: at("crested-helmet", "text-red-400"),
  flesh_of_shadow: at("ghost", "text-violet-300"),
  walking_bastion: at("castle", "text-sky-200"),
  night_colossus: at("giant", "text-indigo-300"),
  wall_of_bones: at("skeleton", "text-zinc-200"),
  spirit_of_the_wilds: at("ph-tree-evergreen", "text-emerald-300"),
  oaken_hide: at("tree-face", "text-lime-300"),
  dawnlit_mail: at("breastplate", "text-amber-300"),
  grave_shroud: at("cape", "text-zinc-300"),

  war_school: at("laurel-crown", "text-amber-300"),
  learning: at("ph-book-open-text", "text-amber-200"),
  greed: at("two-coins", "text-amber-300"),
  regeneration: at("ph-heartbeat", "text-emerald-300"),
  door: at("ph-door-open", "text-sky-300"),
  summon_wolf: at("wolf-head", "text-sky-200"),
  summon_golem: at("rock-golem", "text-stone-300"),
};

/** The parts of the spellbook, in the order they stand on the page. Spells from scrolls have a part of their own. */
export const SPELL_PARTS = { fight: "In a fight", heal: "Healing", aura: "Outside a fight" } as const;
export type SpellPart = keyof typeof SPELL_PARTS;

export function spellPart(s: SpellDef): SpellPart {
  if (s.kind === "heal") return "heal";
  if (s.kind === "aura" || s.kind === "form" || s.kind === "door") return "aura";
  return "fight";
}
