// The Proving Grounds: duels between heroes and the Horned Champion.

export const ARENA = { name: "Proving Grounds", x: 4, y: -6 };

export const DUEL = {
  /** Seconds between two duels of one hero. */
  cooldownSeconds: 10,
  /** After this many rounds the hero with more health (in %) wins. */
  maxRounds: 30,
  /** The arena keeps this share of the pot. */
  feePercent: 5,
  maxStake: 100_000,
  /** Rating: Elo with this K. */
  eloK: 32,
  minLevel: 3,
};

export const BOSS = {
  key: "horned_champion" as const,
  name: "The Horned Champion",
  maxHp: 15_000,
  // Comes back once a day: at a random minute of the next UTC day after it falls (bossRespawnAt), where it fell.
  /** Shared by damage. */
  rewardXp: 40_000,
  rewardGold: 4_000,
  /** The killing blow also wins this. */
  killerItem: "champions_horn" as const,
};

/**
 * The field of the Proving Grounds: size × size cells, (1, 1) in the south-west
 * corner. Heroes come in and leave at the gate. The Champion stands on one cell;
 * after a blow it stays moveSeconds, then walks off one cell, and whoever stands
 * where it was sees which way it went. A hero strikes it once every
 * strikeSeconds, so one alone must follow its tracks. It comes back where it fell.
 */
export const RING = {
  size: 20,
  gate: { x: 10, y: 1 },
  moveSeconds: 10,
  strikeSeconds: 10,
};

/** When the Champion comes back after falling at `now`: a random minute of the next UTC day (`minute` 0–1439). */
export const bossRespawnAt = (now: Date, minute: number) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) + minute * 60_000);

export const atGate = (x: number, y: number) => x === RING.gate.x && y === RING.gate.y;

export const inRing = (x: number, y: number) => x >= 1 && y >= 1 && x <= RING.size && y <= RING.size;

/** Ways the Champion can walk, with the words for its tracks. */
export const RING_WAYS = {
  n: { dx: 0, dy: 1, word: "north" },
  ne: { dx: 1, dy: 1, word: "north-east" },
  e: { dx: 1, dy: 0, word: "east" },
  se: { dx: 1, dy: -1, word: "south-east" },
  s: { dx: 0, dy: -1, word: "south" },
  sw: { dx: -1, dy: -1, word: "south-west" },
  w: { dx: -1, dy: 0, word: "west" },
  nw: { dx: -1, dy: 1, word: "north-west" },
} as const;
export type RingWay = keyof typeof RING_WAYS;
export const isRingWay = (v: unknown): v is RingWay => typeof v === "string" && Object.hasOwn(RING_WAYS, v);

/** One step of the Champion from (x, y) in a random way that stays on the field. */
export function bossStep(x: number, y: number, pick: (n: number) => number) {
  const ways = (Object.keys(RING_WAYS) as RingWay[]).filter((w) => inRing(x + RING_WAYS[w].dx, y + RING_WAYS[w].dy));
  const way = ways[pick(ways.length)];
  return { x: x + RING_WAYS[way].dx, y: y + RING_WAYS[way].dy, way };
}

/** New ratings after a duel. */
export function elo(winner: number, loser: number) {
  const expected = 1 / (1 + 10 ** ((loser - winner) / 400));
  const delta = Math.max(1, Math.round(DUEL.eloK * (1 - expected)));
  return { winner: winner + delta, loser: Math.max(100, loser - delta), delta };
}

/** What the winner gets from a pot of two stakes. */
export const winnings = (stake: number) => Math.floor((2 * stake * (100 - DUEL.feePercent)) / 100);

/**
 * Tournaments at the Proving Grounds: twice a day (UTC hours below). Heroes sign
 * up and pay a fee; at the start each level group fights a knock-out bracket of
 * duels. The pot (fees + the arena's prize) goes to the best four.
 */
export const TOURNAMENT = {
  hoursUtc: [12, 20] as readonly number[],
  tiers: [
    { name: "Squires", from: 3, to: 19, fee: 20, prize: 100 },
    { name: "Knights", from: 20, to: 39, fee: 50, prize: 400 },
    { name: "Champions", from: 40, to: 59, fee: 100, prize: 1000 },
    { name: "Legends", from: 60, to: 999, fee: 200, prize: 2500 },
  ],
  /** Share (%) of the pot for 1st, 2nd and each of the two 3rd places. */
  shares: [55, 25, 10],
  /** The winner of each group also gets this. */
  trophy: "victors_laurel" as const,
  /** The Town Crier calls the tournament out in the top line this many minutes before the start. */
  announceMinutes: 60,
};

/** The Town Crier: a hero row made for news posts, and the news topic for tournaments. */
export const CRIER = { characterId: "system-town-crier-hero", tournamentTopic: "news-tournaments", castleTopic: "news-castles" };

export const tierOf = (level: number) => TOURNAMENT.tiers.findIndex((t) => level >= t.from && level <= t.to);

/** The next tournament start after `now`. */
export function nextTournament(now: Date): Date {
  for (let day = 0; day < 2; day++) {
    for (const h of [...TOURNAMENT.hoursUtc].sort((a, b) => a - b)) {
      const t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + day, h));
      if (t > now) return t;
    }
  }
  throw new Error("no tournament time");
}

/** Gold for each place from a pot; places nobody took go to the winner. */
export function prizes(pot: number, places: number[]): Map<number, number> {
  const out = new Map<number, number>();
  let given = 0;
  for (const p of places) {
    if (p === 1) continue;
    const share = TOURNAMENT.shares[Math.min(p, 3) - 1] ?? 0;
    const gold = Math.floor((pot * share) / 100);
    out.set(p, gold);
    given += p === 3 ? 0 : gold;
  }
  const thirds = places.filter((p) => p === 3).length;
  given += thirds * (out.get(3) ?? 0);
  out.set(1, pot - given);
  return out;
}
