// Castles and sieges. Our own names; the rules follow the original game:
// eight castles, a siege window of one hour a day (a different hour each
// weekday, Moscow time), first the gate, then the citadel. The clan that
// breaks the citadel takes the castle, and every member of the owning clan
// gets luck: a bonus to the chance of crafts and gathering.
// Change balance here, not in the logic.

export type CastleKey = "wolfcrest" | "highspire" | "stormhold" | "ravenmoor" | "sunward" | "tidegate" | "crownrock" | "frostwind";

/** Level 1–8: luck for the owners = level, gate and citadel health = level × SIEGE.hpPerLevel. */
export const CASTLES: Record<CastleKey, { name: string; x: number; y: number; level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; description: string }> = {
  wolfcrest: { name: "Wolfcrest", x: -9, y: 13, level: 1, description: "A grey keep on a wolf-haunted hill." },
  highspire: { name: "Highspire", x: 53, y: 8, level: 2, description: "One slender tower that sees for miles." },
  stormhold: { name: "Stormhold", x: -5, y: -81, level: 3, description: "Thick walls black with rain." },
  ravenmoor: { name: "Ravenmoor", x: 16, y: 126, level: 4, description: "Ravens circle the battlements day and night." },
  sunward: { name: "Sunward", x: 221, y: -122, level: 5, description: "White stone that glows at dawn." },
  tidegate: { name: "Tidegate", x: -28, y: -247, level: 6, description: "A sea fortress; the tide beats on its gate." },
  crownrock: { name: "Crownrock", x: 150, y: 289, level: 7, description: "Built on a crag shaped like a crown." },
  frostwind: { name: "Frostwind", x: 32, y: 73, level: 8, description: "The proudest castle of all, cold and high." },
};

/** Stamina it takes a clan member to travel to a castle the clan holds (Teleport), as to a house (owner's word). */
export const CASTLE_TRAVEL_STAMINA = 1;

export const CASTLE_KEYS = Object.keys(CASTLES) as CastleKey[];

export function isCastleKey(value: unknown): value is CastleKey {
  return typeof value === "string" && Object.hasOwn(CASTLES, value);
}

export function castleAt(x: number, y: number): CastleKey | null {
  return CASTLE_KEYS.find((k) => CASTLES[k].x === x && CASTLES[k].y === y) ?? null;
}

export const SIEGE = {
  /** Siege start hour (Moscow time, UTC+3) by weekday: 0 = Sunday … 6 = Saturday. Each siege lasts one hour. */
  startHourMsk: [15, 16, 17, 18, 19, 20, 21] as readonly number[],
  mskOffsetHours: 3,
  minutes: 60,
  /** Gate and citadel each have level × this much health. The original had 10 000; lower while there are few testers. */
  hpPerLevel: 3_000,
  /** Heroes below this level cannot storm a castle. */
  minLevel: 10,
  /** A defender mends this much of the gate or citadel per repair… */
  repairHp: 500,
  /** …for this much of their own gold. */
  repairGold: 500,
  /** Luck never lifts a chance above this (%), unless it is already higher. */
  luckCap: 90,
};

/** Guards the clan that holds a castle may hire. They stand at the gate in a siege: attackers beat them first. */
export const GUARDS = {
  max: 5,
  /** One guard for a week costs castle level × this much gold from the clan treasury. */
  pricePerLevel: 5_000,
  days: 7,
};

/** The guard of this castle (stronger at higher castles). */
export const guardOf = (key: CastleKey) => `castle_guard_${CASTLES[key].level}` as const;
export const guardPrice = (key: CastleKey) => CASTLES[key].level * GUARDS.pricePerLevel;
/** Guards serving now (0 once the hire has run out). */
export const guardsOn = (c: { guards: number; guardsUntil: Date | null }, now: Date) => (c.guardsUntil && c.guardsUntil > now ? c.guards : 0);

/** Health of the gate (and of the citadel) of a castle. */
export const castleHp = (key: CastleKey) => CASTLES[key].level * SIEGE.hpPerLevel;

/** Luck a castle gives every member of the clan that holds it. */
export const castleLuck = (key: CastleKey) => CASTLES[key].level;

/** A chance (%) with luck added, kept within the cap. */
export function luckyChance(percent: number, luck: number) {
  if (percent <= 0 || luck <= 0) return percent;
  return Math.min(Math.max(percent, SIEGE.luckCap), percent + luck);
}

const HOUR = 3_600_000;

/** The siege of the day that `day` (a Moscow date: y, m, d) holds, as UTC times. */
function siegeOn(y: number, m: number, d: number) {
  const weekday = new Date(Date.UTC(y, m, d)).getUTCDay();
  const start = new Date(Date.UTC(y, m, d, SIEGE.startHourMsk[weekday]) - SIEGE.mskOffsetHours * HOUR);
  return { start, end: new Date(start.getTime() + SIEGE.minutes * 60_000) };
}

/** The siege going on right now, or null. */
export function siegeNow(now: Date): { start: Date; end: Date } | null {
  const msk = new Date(now.getTime() + SIEGE.mskOffsetHours * HOUR);
  const s = siegeOn(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate());
  return now >= s.start && now < s.end ? s : null;
}

/** The start of the next siege after `now` (the current one if it is on). */
export function nextSiege(now: Date): { start: Date; end: Date } {
  const msk = new Date(now.getTime() + SIEGE.mskOffsetHours * HOUR);
  for (let i = 0; i < 8; i++) {
    const s = siegeOn(msk.getUTCFullYear(), msk.getUTCMonth(), msk.getUTCDate() + i);
    if (s.end > now) return s;
  }
  throw new Error("no siege time");
}

/** "Mon 16:00–17:00" lines for the rules, in Moscow time. */
export const SIEGE_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
