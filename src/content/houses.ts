// Houses: a row of houses along the walls of every city. A hero buys one,
// rests there for free, keeps things in its chest, gives keys to friends,
// lets it out for a week or sells it. Change balance here, not in the logic.

import { BUILDINGS, CAPITAL, CITY_DEFS, CITY_RADIUS, TOWN_BUILDINGS, type BuildingKey, type CityKey } from "./world";

export const HOUSE = {
  /** Price of a house in each city (the capital is dearest, far cities cheaper). */
  price: {
    hearthmere: 100_000,
    elmswatch: 20_000,
    greyhollow: 18_000,
    saltmarch: 16_000,
    ironreach: 14_000,
    thornvale: 14_000,
    emberfall: 14_000,
    frostgate: 12_000,
    duskmoor: 10_000,
    anvilhold: 10_000,
  } as Record<CityKey, number>,
  /** A hero owns at most this many houses. */
  maxOwned: 1,
  /** The chest holds level × this many things. */
  chestPerLevel: 500,
  maxLevel: 5,
  /** Raising the house from level n to n + 1 costs price × this × n. */
  upgradeShare: 0.5,
  /** Selling back to the city returns this share of everything paid. */
  sellBack: 0.5,
  /** Friends' keys a house can have at once (they rest and open the chest). */
  maxKeys: 5,
  /** Tenants at once (they only rest; the chest stays shut). */
  maxTenants: 5,
  /** Stamina for the road home from anywhere. */
  homeStamina: 1,
  /** A tenant's key lasts this many days. */
  rentDays: 7,
  maxRent: 100_000,
  maxSale: 10_000_000,
  nameMin: 3,
  nameMax: 30,
};

const has = (city: CityKey, key: BuildingKey) => city === CAPITAL || TOWN_BUILDINGS.includes(key);

/** Houses stand on the street tiles along the city wall (the outer ring of the city map). */
export function isHousePlot(city: CityKey, x: number, y: number) {
  if (Math.abs(x) > CITY_RADIUS || Math.abs(y) > CITY_RADIUS) return false;
  if (Math.abs(x) !== CITY_RADIUS && Math.abs(y) !== CITY_RADIUS) return false;
  return !(Object.keys(BUILDINGS) as BuildingKey[]).some((k) => has(city, k) && BUILDINGS[k].x === x && BUILDINGS[k].y === y);
}

/** Every house plot of a city. */
export function housePlots(city: CityKey) {
  const list: { x: number; y: number }[] = [];
  for (let y = CITY_RADIUS; y >= -CITY_RADIUS; y--) for (let x = -CITY_RADIUS; x <= CITY_RADIUS; x++) if (isHousePlot(city, x, y)) list.push({ x, y });
  return list;
}

export const housePrice = (city: CityKey) => HOUSE.price[city];
export const chestSize = (level: number) => level * HOUSE.chestPerLevel;
export const upgradeCost = (city: CityKey, level: number) => Math.round(housePrice(city) * HOUSE.upgradeShare * level);

/** Everything paid for a house of this level (purchase and upgrades). */
export function housePaid(city: CityKey, level: number) {
  let sum = housePrice(city);
  for (let l = 1; l < level; l++) sum += upgradeCost(city, l);
  return sum;
}

export const sellBackPrice = (city: CityKey, level: number) => Math.floor(housePaid(city, level) * HOUSE.sellBack);

/** A house sign: letters, digits, spaces and simple marks. Null if it does not fit. */
export function cleanHouseName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length < HOUSE.nameMin || name.length > HOUSE.nameMax) return null;
  if (!/^[\p{L}\p{N} '’\-.,!]+$/u.test(name)) return null;
  return name;
}

export const cityName = (city: CityKey) => CITY_DEFS[city].name;
