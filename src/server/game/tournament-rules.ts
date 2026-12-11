// A knock-out bracket, without the database: pairs fight, winners go on, an odd
// hero waits a round. Places: 1 the winner, 2 the final's loser, 3 the semi-finals' losers.

import type { Rng } from "./combat";

export type Bout<T> = { round: number; a: T; b: T | null; winner: T; rounds: number };

export function runBracket<T>(entrants: T[], fight: (a: T, b: T) => { winner: 0 | 1; rounds: number }, rng: Rng) {
  // Shuffle so the draw is fair.
  let alive = [...entrants];
  for (let i = alive.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [alive[i], alive[j]] = [alive[j], alive[i]];
  }
  const bouts: Bout<T>[] = [];
  const out: { who: T; round: number }[] = [];
  let round = 0;
  while (alive.length > 1) {
    round++;
    const next: T[] = [];
    for (let i = 0; i < alive.length; i += 2) {
      const a = alive[i];
      const b = alive[i + 1];
      if (b === undefined) {
        bouts.push({ round, a, b: null, winner: a, rounds: 0 });
        next.push(a);
        continue;
      }
      const r = fight(a, b);
      const [win, lose] = r.winner === 0 ? [a, b] : [b, a];
      bouts.push({ round, a, b, winner: win, rounds: r.rounds });
      out.push({ who: lose, round });
      next.push(win);
    }
    alive = next;
  }
  const places = new Map<T, number>();
  if (alive.length === 1) places.set(alive[0], 1);
  for (const o of out) {
    if (o.round === round) places.set(o.who, 2);
    else if (o.round === round - 1) places.set(o.who, 3);
  }
  return { bouts, places, rounds: round };
}
