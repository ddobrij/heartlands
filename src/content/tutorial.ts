// The newcomer's guide: a chain of tasks that walks through the whole game.
// Each task finishes when the player does the matching thing. Our own texts.

import type { ItemKey } from "./items";

export type TutorialEvent =
  | "kill_city"
  | "leave_city"
  | "kill_wild"
  | "dig_gold"
  | "mine_ore"
  | "forge"
  | "wear"
  | "chat";

export type TutorialTask = {
  event: TutorialEvent;
  title: string;
  hint: string;
  reward: { gold: number; items?: Partial<Record<ItemKey, number>> };
};

export const TUTORIAL: TutorialTask[] = [
  {
    event: "kill_city",
    title: "Clear the streets",
    hint: "Step off the Town Square onto any street (the ▫ squares on the map) and press ⚔ Attack on an animal. City animals drop pelts but give no experience.",
    reward: { gold: 3 },
  },
  {
    event: "leave_city",
    title: "Out of the walls",
    hint: "Walk to the City Gate [3S / 0E] — three steps South from the square — and press » Leave the city. You will be on the world map.",
    reward: { gold: 2 },
  },
  {
    event: "kill_wild",
    title: "First real fight",
    hint: "Walk the open lands of the world map. Monsters jump at you there; defeat one. They give experience. If health runs low, drink ale at the tavern or take a room at the inn.",
    reward: { gold: 5 },
  },
  {
    event: "dig_gold",
    title: "Gold under your feet",
    hint: "Copperpenny Diggings is at [7S / 3W] of the world map. Go down into the mine and dig until you find a nugget.",
    reward: { gold: 5 },
  },
  {
    event: "mine_ore",
    title: "Ore for a blade",
    hint: "Fivecoin Mine is at [7N / 5E] of the world map. Go down and mine a piece of ore. Copper, Tin and Iron make weapons.",
    reward: { gold: 3, items: { copper_ore: 2 } },
  },
  {
    event: "forge",
    title: "Your own weapon",
    hint: "Back in the city, the Weaponsmith's Forge is at [2N / 1E]. Put one or two pieces of ore on the anvil and forge. This first time the old smith guides your hand, so it cannot fail.",
    reward: { gold: 5 },
  },
  {
    event: "wear",
    title: "Gear up",
    hint: "Open » Bag and press » Wear on your new piece. Its power is added to your attack or defense.",
    reward: { gold: 5 },
  },
  {
    event: "chat",
    title: "Meet the town",
    hint: "The Copper Kettle tavern is at [1N / 2E]. Go inside and say hello in the chat. Other heroes are there to help.",
    reward: { gold: 10 },
  },
];

/** The task a player with this tutorial step is on, or null when done. */
export function currentTask(step: number): TutorialTask | null {
  return step >= 0 && step < TUTORIAL.length ? TUTORIAL[step] : null;
}
