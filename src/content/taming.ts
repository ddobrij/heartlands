// Taming wild monsters. Change balance here, not in the logic.

export const TAMING = {
  /** Chance in percent = skill × chanceFactor / monster level, kept between min and max. As in the old game: skill / level × class bonus (Pathfinder 3, Spiritcaller 2, others 1). */
  chanceFactor: 1,
  minChance: 1,
  maxChance: 100,
  /** How long a pet stays: base minutes + minutes per skill point. */
  serviceMinutes: 30,
  serviceMinutesPerSkill: 3,
  /** A pet's blow is never more than this share (percent) of its owner's attack. */
  maxDamageShare: 50,
};

/** Rare companions: met only far from the capital, hard to tame, they stay a whole day and hit harder. */
export const COMPANION = {
  /** Companion → the distance from the capital (steps) where it starts to appear. */
  from: { griffin: 150, unicorn: 200, emerald_dragon: 250 } as Record<string, number>,
  /** Chance (%) that a monster you meet out there is a companion instead. */
  appearChance: 4,
  /** Taming a companion is this many times harder. */
  tameDivider: 3,
  /** A tamed companion stays this many hours. */
  hours: 24,
  /** Its blow is at most this share (%) of its owner's attack (an ordinary pet: maxDamageShare). */
  damageShare: 80,
};

export const isCompanion = (monster: string) => Object.hasOwn(COMPANION.from, monster);
