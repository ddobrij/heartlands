// Dice with luck: pure, so tests can use them (the castle luck lookup lives in luck.ts).

import { luckyChance } from "@/content/castles";
import type { Rng } from "./combat";
import { rollChance, serverRng } from "./rng";

/**
 * Dice with the hero's luck added to the FIRST chance rolled — the success of the craft or the find.
 * Later rolls (a new skill point, …) stay plain, so luck never speeds up skills.
 * Make a fresh one for every action.
 */
export function luckyRng(luck: number): Rng {
  if (luck <= 0) return serverRng;
  let used = false;
  return {
    int: serverRng.int,
    chance: (percent: number) => {
      if (used) return rollChance(percent);
      used = true;
      return rollChance(luckyChance(percent, luck));
    },
  };
}

