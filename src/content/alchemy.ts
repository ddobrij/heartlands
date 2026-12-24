// Alchemy: elixirs brewed from herbs and fish. Our own numbers.

export const ELIXIR_PARTS = ["life", "mana", "attack", "defense", "stamina"] as const;
export type ElixirPart = (typeof ELIXIR_PARTS)[number];

export const ALCHEMY = {
  /** Each ingredient's power is multiplied by this in the elixir. */
  brewFactor: 2,
  /** Alchemy stops growing here (as in the old game). */
  maxSkill: 2000,
  /** At most this many ingredients in one brew. */
  maxIngredients: 20,
  /** Success (%) = skill × successPerSkill / ingredients (rounded up), within min..max. As in the old game: Alchemy / ingredients. */
  successPerSkill: 1,
  successMin: 10,
  successMax: 90,
  /** Skill-up chance (%) after a good brew = ingredients × this / skill, at most skillUpMax. As in the old game: 1 / (skill / (ingredients × 5)), a share, so × 500 in %. */
  skillUpPerIngredient: 500,
  skillUpMax: 100,
  /** A poisonous herb in the pot explodes: damage = poison × this (never below 1 health). */
  blastFactor: 2,
  /** The pawnshop pays this much gold per point of an elixir, and per point of a vial's poison, before the Trading bonus:
   *  a few percent over the herbs at the best chance (tests/craft-prices.test.ts). */
  goldPerPoint: 0.15,
  goldPerPoison: 0.23,
  /** Attack and defense from elixirs last for one fight and stack up to this. */
  maxBuff: 500,
  /** Poison vials: brewed from poisonous herbs only (power adds up), thrown in a fight. */
  vialMaxPoison: 1600,
};

export const ELIXIR_LABEL: Record<ElixirPart, string> = {
  life: "Life",
  mana: "Mana",
  attack: "Attack",
  defense: "Defense",
  stamina: "Stamina",
};
