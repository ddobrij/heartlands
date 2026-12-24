import { HERB_TERRAINS, TREE_TERRAINS, isRiver, wildSpot } from "./nature";
import { MAP_RADIUS, RIVER_NAME, patchAt } from "@/content/nature";
// World rules: tiles, walking, stamina. Pure functions, easy to test.

import {
  BUILDINGS,
  CAPITAL,
  CITY_DEFS,
  TOWN_BUILDINGS,
  isCityKey,
  type CityKey,
  CAPITAL_NAME,
  CITY_RADIUS,
  OPEN_RADIUS,
  PLACES,
  STAMINA_REGEN_SECONDS,
  STAMINA_REST_CAP,
  STEP_COST,
  TERRAINS,
  WORLD_LIMIT,
  type BuildingKey,
} from "@/content/world";
import type { MineKey } from "@/content/gathering";
import { TRADER_GROUPS, traderAt } from "@/content/quests";
import { CLASSES, MASTERIES, UNBINDER, classTrainerAt } from "@/content/classes";
import { LANDMARKS } from "@/content/ahead";
import { ARENA, RING } from "@/content/arena";
import { CASTLES, castleAt, type CastleKey } from "@/content/castles";
import { isHousePlot } from "@/content/houses";
import { CITY_MONSTERS, type MonsterKey } from "@/content/monsters";
import { regenNow, regenSecondsToNext, regenSettle } from "./regen";

export const DIRECTIONS = {
  n: { dx: 0, dy: 1, label: "North" },
  ne: { dx: 1, dy: 1, label: "North-East" },
  e: { dx: 1, dy: 0, label: "East" },
  se: { dx: 1, dy: -1, label: "South-East" },
  s: { dx: 0, dy: -1, label: "South" },
  sw: { dx: -1, dy: -1, label: "South-West" },
  w: { dx: -1, dy: 0, label: "West" },
  nw: { dx: -1, dy: 1, label: "North-West" },
} as const;
export type Direction = keyof typeof DIRECTIONS;

export function isDirection(value: unknown): value is Direction {
  return typeof value === "string" && Object.hasOwn(DIRECTIONS, value);
}

/** A position: on a city's own map (inCity; `city`, the capital if missing) or on the world map. */
export type Pos = { x: number; y: number; inCity: boolean; city?: string | null };

/** The city key of a position (the capital if unknown). */
export function cityOf(pos: { city?: string | null }): CityKey {
  return isCityKey(pos.city) ? pos.city : CAPITAL;
}

/** Does this city have that building? */
export function cityHas(city: CityKey, key: BuildingKey) {
  return city === CAPITAL || TOWN_BUILDINGS.includes(key);
}

/** The building's name in this city. */
export function buildingName(key: BuildingKey, city: CityKey) {
  if (city === CAPITAL) return BUILDINGS[key].name;
  const town = CITY_DEFS[city].name;
  const names: Partial<Record<BuildingKey, string>> = {
    square: `${town} Square`,
    gate: `${town} Gate`,
    inn: `${town} Inn`,
    tavern: `${town} Tavern`,
    bank: `Bank of Hearthmere, ${town} branch`,
  };
  return names[key] ?? BUILDINGS[key].name;
}

/** Is the character standing at this building (inside a city that has it)? */
export function atBuilding(c: Pos, key: BuildingKey) {
  return c.inCity && cityHas(cityOf(c), key) && c.x === BUILDINGS[key].x && c.y === BUILDINGS[key].y;
}

/** Is (x, y) inside the capital's own map? */
export function isCityTile(x: number, y: number) {
  return Math.abs(x) <= CITY_RADIUS && Math.abs(y) <= CITY_RADIUS;
}

/** Where you stand after leaving the city: the capital's tile on the world map. */
export const CAPITAL_ON_WORLD = { x: 0, y: 0 };
/** Where you stand after entering the city: at the gate. */
export const CITY_GATE = { x: BUILDINGS.gate.x, y: BUILDINGS.gate.y };

/** Small deterministic hash, so each tile always has the same landscape. */
function tileHash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function buildingAt(x: number, y: number, city: CityKey = CAPITAL) {
  return (Object.entries(BUILDINGS) as [BuildingKey, (typeof BUILDINGS)[BuildingKey]][]).find(
    ([key, b]) => b.x === x && b.y === y && cityHas(city, key),
  );
}

/**
 * Animals standing on a city street tile (city map coordinates). The same
 * tile always has the same animals.
 */
export function cityAnimals(x: number, y: number, city: string | null = CAPITAL): MonsterKey[] {
  // Street animals live only in the capital.
  if (cityOf({ city }) !== CAPITAL || !isCityTile(x, y) || buildingAt(x, y)) return [];
  const h = tileHash(x, y);
  const count = 1 + (h % 2);
  const start = (h >>> 4) % CITY_MONSTERS.length;
  return Array.from({ length: count }, (_, i) => CITY_MONSTERS[(start + i) % CITY_MONSTERS.length]);
}

export type Tile = {
  x: number;
  y: number;
  zone: "city" | "wilds";
  title: string;
  description: string;
  building?: BuildingKey;
  mine?: MineKey;
  /** The capital's tile on the world map (you can enter the city here). */
  capital?: boolean;
  /** A city's tile on the world map (you can enter it here). */
  city?: CityKey;
  opensInStep?: number;
  /** The Brightwater river: you can fish here. */
  river?: boolean;
  /** Wild herbs grow here. */
  herbs?: boolean;
  /** Trees to chop here. */
  trees?: boolean;
  /** The Nut Grove: chopping gives nuts. */
  nuts?: boolean;
  /** A place that opens in a later stage (see What's ahead). */
  landmark?: boolean;
  /** A castle clans fight over. */
  castle?: CastleKey;
  /** A house plot along the city wall. */
  house?: boolean;
  /** No wild monsters jump at you here: the capital's tile, mines, other cities (and bosses' lairs later). */
  safe?: boolean;
};

/** A tile of a city's own map (the capital by default). */
export function cityTile(x: number, y: number, city: string | null = CAPITAL): Tile {
  const key0 = cityOf({ city });
  const entry = buildingAt(x, y, key0);
  if (entry) {
    const [key, b] = entry;
    return { x, y, zone: "city", title: buildingName(key, key0), description: b.description, building: key, opensInStep: b.opensInStep, safe: true };
  }
  if (isHousePlot(key0, x, y)) {
    return { x, y, zone: "city", title: `${CITY_DEFS[key0].name} houses`, description: "A row of houses along the city wall. Heroes buy them, rest and keep their things here.", house: true, safe: true };
  }
  return { x, y, zone: "city", title: `${CITY_DEFS[key0].name} streets`, description: "Cobbled streets between stone houses.", safe: true };
}

/** A tile of the world map. */
export function worldTile(x: number, y: number): Tile {
  if (x === CAPITAL_ON_WORLD.x && y === CAPITAL_ON_WORLD.y) {
    return { x, y, zone: "wilds", title: CAPITAL_NAME, description: "The walls of the capital. Guards watch the gate.", capital: true, city: CAPITAL, safe: true };
  }
  const place = PLACES.find((p) => p.x === x && p.y === y);
  if (place) {
    return { x, y, zone: "wilds", title: place.name, description: place.description, mine: place.mine, opensInStep: place.opensInStep, safe: true };
  }
  if (x === ARENA.x && y === ARENA.y) {
    return { x, y, zone: "wilds", title: ARENA.name, description: "Sand, banners and a roaring crowd. Heroes meet here in tournaments, and the Horned Champion waits.", safe: true };
  }
  const castle = castleAt(x, y);
  if (castle) {
    return { x, y, zone: "wilds", title: CASTLES[castle].name, description: `${CASTLES[castle].description} A castle clans fight over.`, castle, safe: true };
  }
  const mark = LANDMARKS.find((l) => l.x === x && l.y === y);
  if (mark) {
    return { x, y, zone: "wilds", title: mark.name, description: `${mark.description} Opens in stage ${mark.stage}.`, landmark: true, safe: true };
  }
  const cityKey = (Object.keys(CITY_DEFS) as CityKey[]).find((k) => CITY_DEFS[k].x === x && CITY_DEFS[k].y === y);
  if (cityKey) {
    return { x, y, zone: "wilds", title: CITY_DEFS[cityKey].name, description: "City walls and a gate. Guards wave travellers in.", city: cityKey, safe: true };
  }
  const teacher = classTrainerAt(x, y);
  if (teacher) {
    if (teacher.kind === "unbinder") return { x, y, zone: "wilds", title: UNBINDER.name, description: "A hut of white stones. Here bonds are undone.", safe: true };
    const def = teacher.kind === "class" ? CLASSES[teacher.key] : MASTERIES[teacher.key];
    return { x, y, zone: "wilds", title: def.trainer.name, description: `The ${def.name} trainer waits for worthy students.`, safe: true };
  }
  const who = traderAt(x, y);
  if (who) {
    const name = who.kind === "trader" ? who.trader.name : TRADER_GROUPS[who.group].master.name;
    const description = who.kind === "trader" ? "A trader has set up a little stall by the road." : `The trademaster of ${TRADER_GROUPS[who.group].name} counts coins in a tent.`;
    return { x, y, zone: "wilds", title: name, description, safe: true };
  }
  if (isRiver(x, y)) {
    if (y === 0) return { x, y, zone: "wilds", title: "Brightwater Bridge", description: "An old stone bridge. Anglers sit on its edge.", river: true };
    return { x, y, zone: "wilds", title: `${RIVER_NAME} River`, description: "A wide, slow river. A shallow ford lets you wade across.", river: true };
  }
  if (x === 0 || y === 0) return { x, y, zone: "wilds", title: "Old Road", description: "A dusty road worn by carts and boots." };
  const patch = patchAt(x, y);
  if (patch) {
    if (patch.kind === "glade") return { x, y, zone: "wilds", title: patch.name, description: "A sunny glade thick with herbs: they grow on every step here.", herbs: true };
    if (patch.kind === "grove") return { x, y, zone: "wilds", title: patch.name, description: "A quiet grove: good trees stand on every step here.", trees: true };
    return { x, y, zone: "wilds", title: patch.name, description: "Old hazels, walnuts and cedars, the farthest grove of all. Only here do trees give nuts.", trees: true, nuts: true };
  }
  const terrain = TERRAINS[tileHash(x, y) % TERRAINS.length];
  const spot = wildSpot(x, y);
  const herbs = spot && HERB_TERRAINS.includes(terrain);
  const trees = spot && TREE_TERRAINS.includes(terrain);
  return {
    x,
    y,
    zone: "wilds",
    title: terrain,
    description: herbs
      ? `Open ${terrain.toLowerCase()} of the Heartlands. Herbs grow on this spot.`
      : trees
        ? `Open ${terrain.toLowerCase()} of the Heartlands. Good trees stand on this spot.`
        : `Open ${terrain.toLowerCase()} of the Heartlands.`,
    herbs,
    trees,
  };
}

export function describeTile(pos: Pos): Tile {
  return pos.inCity ? cityTile(pos.x, pos.y, pos.city) : worldTile(pos.x, pos.y);
}

type StaminaState = { stamina: number; maxStamina: number; staminaUpdatedAt: Date };
/** Rest gives stamina only up to STAMINA_REST_CAP; what a hero has above it stays as it is. */
const staminaRegen = (c: StaminaState) => ({
  value: c.stamina,
  max: Math.min(c.maxStamina, Math.max(STAMINA_REST_CAP, c.stamina)),
  updatedAt: c.staminaUpdatedAt,
});

/** Stamina right now, counting what came back since it was last saved. */
export function currentStamina(c: StaminaState, now: Date) {
  return regenNow(staminaRegen(c), now, STAMINA_REGEN_SECONDS);
}

/** Stamina right now and the timestamp to save with it. Change `value` and save both. */
export function settleStamina(c: StaminaState, now: Date) {
  return regenSettle(staminaRegen(c), now, STAMINA_REGEN_SECONDS);
}

/** Seconds until the next stamina point (0 if rest gives no more). */
export function secondsToNextStamina(c: StaminaState, now: Date) {
  return regenSecondsToNext(staminaRegen(c), now, STAMINA_REGEN_SECONDS);
}

/** Why a step is not possible, or null if it is. */
export function blockedReason(from: Pos, to: { x: number; y: number }): string | null {
  if (from.inCity) {
    return isCityTile(to.x, to.y) ? null : "The city wall. Leave through the City Gate.";
  }
  if (Math.abs(to.x) > WORLD_LIMIT || Math.abs(to.y) > WORLD_LIMIT) return "The edge of the world.";
  if (Math.max(Math.abs(to.x), Math.abs(to.y)) > OPEN_RADIUS) {
    return "These lands are not open yet. They unlock in a later stage.";
  }
  return null;
}

export type MoveState = Pos & {
  stamina: number;
  maxStamina: number;
  staminaUpdatedAt: Date;
};

/**
 * One step on the current map. Returns the new position and stamina, or why
 * it failed. Every step costs stamina, in the city too.
 */
export function step(state: MoveState, direction: Direction, now: Date):
  | { ok: true; x: number; y: number; stamina: number; staminaUpdatedAt: Date }
  | { ok: false; reason: string } {
  const d = DIRECTIONS[direction];
  const to = { x: state.x + d.dx, y: state.y + d.dy };
  const blocked = blockedReason(state, to);
  if (blocked) return { ok: false, reason: blocked };

  const settled = settleStamina(state, now);
  const cost = STEP_COST;
  if (settled.value < cost) {
    return { ok: false, reason: `You are exhausted. Eat, drink, take an elixir or rest at the inn, or wait a little: rest gives back up to ${STAMINA_REST_CAP} stamina.` };
  }
  return { ok: true, x: to.x, y: to.y, stamina: settled.value - cost, staminaUpdatedAt: settled.updatedAt };
}

/** Which of the 8 directions are open from here (for the buttons). */
export function exits(pos: Pos) {
  return Object.fromEntries(
    (Object.keys(DIRECTIONS) as Direction[]).map((dir) => {
      const d = DIRECTIONS[dir];
      return [dir, blockedReason(pos, { x: pos.x + d.dx, y: pos.y + d.dy }) === null];
    }),
  ) as Record<Direction, boolean>;
}

/** Text for coordinates, e.g. "3N / 2W". */
export function formatCoords(x: number, y: number) {
  return `${Math.abs(y)}${y >= 0 ? "N" : "S"} / ${Math.abs(x)}${x >= 0 ? "E" : "W"}`;
}

/** A cell of the Proving Grounds field, written like the world map: counted from the middle of the field. */
export const ringCoords = (x: number, y: number) => formatCoords(x - RING.centre.x, y - RING.centre.y);

/** What grows back around the hero, in seconds: the herbs and the tree underfoot (0 = ready), and every felled tree on the small map. */
export type Regrow = { herbs: number; wood: number; felled: { x: number; y: number; seconds: number }[] };

/** The tiles of the small map around this one where trees for chopping stand. */
export function treesAround(x: number, y: number) {
  const out: { x: number; y: number }[] = [];
  for (let dy = -MAP_RADIUS; dy <= MAP_RADIUS; dy++)
    for (let dx = -MAP_RADIUS; dx <= MAP_RADIUS; dx++) if (worldTile(x + dx, y + dy).trees) out.push({ x: x + dx, y: y + dy });
  return out;
}
