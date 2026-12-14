// World data: our own layout of the capital and the lands around it.
// Two maps: the capital's own small map (streets, buildings; [0, 0] is the
// Town Square) and the world map, 600 × 600 tiles, where the whole capital
// is one tile at [0, 0]. x grows to the East, y grows to the North.
// Change the layout here, not in the logic.

import type { MineKey } from "./gathering";

/** The world map goes from -WORLD_LIMIT to +WORLD_LIMIT on both axes (600 × 600). */
export const WORLD_LIMIT = 300;

/** Players may walk this far from the capital (the whole map since stage 2). */
export const OPEN_RADIUS = 300;

/** The capital's own map covers x and y from -CITY_RADIUS to +CITY_RADIUS. */
export const CITY_RADIUS = 3;
export const CAPITAL_NAME = "Hearthmere";

/** Walking: stamina per step on the world map (inside the city is free). */
export const STEP_COST = 1;

/** Stamina comes back by itself: 1 point every N seconds. */
export const STAMINA_REGEN_SECONDS = 30;

export const INN_PRICE = 50; // gold for a full rest at the inn
/** At most this many inn rests in any 24 hours. */
export const INN_PER_DAY = 3;
/** Inn rests still allowed now, from the times of the past ones. */
export function innLeft(rests: Date[], now: Date) {
  const recent = rests.filter((t) => now.getTime() - t.getTime() < 24 * 3600_000);
  return { left: Math.max(0, INN_PER_DAY - recent.length), recent, nextAt: recent.length >= INN_PER_DAY ? new Date(Math.min(...recent.map((t) => t.getTime())) + 24 * 3600_000) : null };
}

export type BuildingKey =
  | "square"
  | "gate"
  | "inn"
  | "tavern"
  | "bank"
  | "market"
  | "pawnshop"
  | "engraver"
  | "smithy"
  | "shelter"
  | "cartographer"
  | "alchemist"
  | "tailor"
  | "carpenter"
  | "jeweller"
  | "guild"
  | "herbshop";

/** Buildings inside the capital (our own layout). */
export const BUILDINGS: Record<
  BuildingKey,
  { name: string; x: number; y: number; description: string; opensInStep?: number }
> = {
  square: { name: "Town Square", x: 0, y: 0, description: "The heart of Hearthmere. Notices are pinned to an old oak." },
  gate: { name: "City Gate", x: 0, y: -3, description: "The only way out of the city. Beyond it the wilds begin." },
  inn: { name: "The Sleeping Fox Inn", x: -2, y: 1, description: "Warm beds and hot soup. A full rest costs a few coins." },
  tavern: { name: "The Copper Kettle", x: 2, y: 1, description: "Gossip, songs and the city chat." },
  bank: { name: "Bank of Hearthmere", x: -2, y: -1, description: "Keeps your gold and items safe." },
  market: { name: "Market Row", x: 2, y: -1, description: "Players sell their goods here." },
  pawnshop: { name: "Pawnshop", x: 3, y: -2, description: "Buys anything, pays little." },
  engraver: { name: "Engraver's Workshop", x: -3, y: 2, description: "Gives a piece of gear its own name, once and for good." },
  smithy: { name: "Weaponsmith's Forge", x: 1, y: 2, description: "Anvils, bellows and the smell of hot iron. Forge and upgrade gear here." },
  shelter: { name: "Wanderer's Rest", x: -1, y: -2, description: "A free bench and a shared chest for newcomers." },
  cartographer: { name: "Cartographer", x: -3, y: -2, description: "Maps of the realm. With a city's map you can travel there in a blink." },
  alchemist: { name: "Alchemist's Lab", x: 3, y: 2, description: "Bubbling pots and shelves of dried herbs. Brew elixirs here." },
  tailor: { name: "Tanner's Workshop", x: -3, y: 0, description: "Racks of drying hides. Sew hats, gloves, cloaks and boots here." },
  herbshop: { name: "Herbalist's Stall", x: 1, y: 0, description: "Bunches of dried herbs and little bottles. Dear, but always open." },
  guild: { name: "Guild Hall", x: 1, y: -2, description: "A long hall with a board of tasks. Three new ones every day." },
  jeweller: { name: "Jeweller", x: -1, y: 2, description: "Loupes, tweezers and tiny scales. Combine gems and artifacts, set stones into gear." },
  carpenter: { name: "Bowyer's Workshop", x: 3, y: 0, description: "Shavings on the floor, bows on the wall. Carve bows, staves and arrows here." },
};

/** Buildings every other city has (same spots as in the capital). */
export const TOWN_BUILDINGS: BuildingKey[] = ["square", "gate", "inn", "tavern", "bank", "market", "pawnshop", "cartographer", "alchemist", "tailor", "carpenter", "jeweller", "guild", "herbshop"];

/** Teleport: stamina it takes to travel by map. */
export const TELEPORT_STAMINA = 10;

/** Places on the world map. */
export const PLACES: {
  name: string;
  x: number;
  y: number;
  description: string;
  mine?: MineKey;
  opensInStep?: number;
}[] = [
  { name: "Copperpenny Diggings", x: -3, y: -7, description: "A shallow gold mine. Prospectors dig here.", mine: "copperpenny" },
  { name: "Fivecoin Mine", x: 5, y: 7, description: "An old ore mine with creaking supports.", mine: "fivecoin" },
  { name: "Glimmerdeep", x: 11, y: -9, description: "A gem mine. Crystals glitter in the lamplight.", mine: "glimmerdeep" },
  { name: "The Pit", x: -24, y: 4, description: "A deep shaft with good ore. Which ore, changes every day.", mine: "pit" },
  { name: "Sunreef Diggings", x: 47, y: 63, description: "Gold glints in a dry river bed. Twice the nuggets of Copperpenny.", mine: "sunreef" },
  { name: "Kingsgold", x: -138, y: -151, description: "The old royal gold mine. Three times the nuggets, and monsters at the door.", mine: "kingsgold" },
  { name: "Irondeep", x: -71, y: 88, description: "A deep ore mine: cobalt, tungsten, titanium.", mine: "irondeep" },
  { name: "Starfall Mine", x: 214, y: -187, description: "Where a star fell. Platinum, adamantite, starsteel.", mine: "starfall" },
  { name: "Crystal Hollow", x: 93, y: 31, description: "A cave of clear crystal. Aquamarines and shards.", mine: "crystal_hollow" },
  { name: "Dragon's Eye", x: -203, y: 176, description: "A gem cave shaped like a huge eye. The rarest stones.", mine: "dragons_eye" },
];

export type CityKey =
  | "hearthmere"
  | "elmswatch"
  | "greyhollow"
  | "saltmarch"
  | "thornvale"
  | "emberfall"
  | "frostgate"
  | "duskmoor"
  | "ironreach"
  | "anvilhold";

export const CAPITAL: CityKey = "hearthmere";

/** Every city on the world map, with the price of its travel map at the cartographer. */
export const CITY_DEFS: Record<CityKey, { name: string; x: number; y: number; mapPrice: number }> = {
  hearthmere: { name: "Hearthmere", x: 0, y: 0, mapPrice: 0 },
  elmswatch: { name: "Elmswatch", x: 27, y: 33, mapPrice: 30 },
  greyhollow: { name: "Greyhollow", x: -73, y: 66, mapPrice: 60 },
  saltmarch: { name: "Saltmarch", x: 97, y: -104, mapPrice: 120 },
  thornvale: { name: "Thornvale", x: -134, y: -127, mapPrice: 450 },
  emberfall: { name: "Emberfall", x: 166, y: 173, mapPrice: 900 },
  frostgate: { name: "Frostgate", x: -204, y: 196, mapPrice: 2_800 },
  duskmoor: { name: "Duskmoor", x: -253, y: -246, mapPrice: 8_500 },
  ironreach: { name: "Ironreach", x: 247, y: 84, mapPrice: 1_100 },
  anvilhold: { name: "Anvilhold", x: -181, y: -38, mapPrice: 9_500 },
};

export function isCityKey(value: unknown): value is CityKey {
  return typeof value === "string" && Object.hasOwn(CITY_DEFS, value);
}

/** Cities other than the capital (for lists). */
export const CITIES = (Object.keys(CITY_DEFS) as CityKey[])
  .filter((k) => k !== CAPITAL)
  .map((key) => ({ key, ...CITY_DEFS[key] }));

/** Landscape of the world map, chosen per tile (roads run along the axes). */
export const TERRAINS = ["Meadow", "Fields", "Forest", "Hills", "Woods", "Heath"] as const;
