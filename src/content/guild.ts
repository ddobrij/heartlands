// The Guild Hall: three fresh tasks every day in every city. Hunt monsters
// around the city or bring goods. Our own numbers.

import { ITEMS, type ItemKey } from "./items";
import { MONSTERS, WILD_ZONES, type MonsterKey } from "./monsters";
import { CITY_DEFS, type CityKey } from "./world";

export const GUILD = {
  tasksPerDay: 3,
  /** Hunt rewards: monster experience × count × huntXpFactor, gold = monster's top gold × count. */
  huntXpFactor: 1.5,
  /** Bring rewards: item price × count × bringGoldFactor gold and × bringXpFactor experience. */
  bringGoldFactor: 2,
  bringXpFactor: 15,
};

/** Goods the guild asks for, by how far the city is from the capital. */
const BRING: ItemKey[][] = [
  ["rat_pelt", "birch_log", "pine_log", "copper_ore", "zinc_ore", "shepherds_purse", "marsh_arnica", "gudgeon", "roach"],
  ["wolf_pelt", "boar_hide", "ash_log", "oak_log", "iron_ore", "chromium_ore", "yarrow", "thyme", "perch", "crystal_shard"],
  ["lynx_pelt", "bear_pelt", "yew_log", "cobalt_ore", "manganese_ore", "valerian", "edelweiss", "carp", "rune_stone", "tiny_ruby"],
  ["troll_hide", "wyvern_hide", "ironwood_log", "titanium_ore", "antimony_ore", "mandrake", "ginseng", "sturgeon", "tiny_diamond", "tiny_aquamarine"],
];

/** Extra prize on the third task of the day. */
const PRIZES: ItemKey[] = ["rune_stone", "tiny_ruby", "tiny_emerald", "tiny_topaz", "crystal_shard", "shard_of_life"];

export type GuildTask = {
  id: string;
  city: CityKey;
  kind: "hunt" | "bring";
  monster?: MonsterKey;
  item?: ItemKey;
  need: number;
  xp: number;
  gold: number;
  prize?: ItemKey;
};

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** "2026-12-10" in UTC: tasks change at midnight UTC. */
export const guildDay = (now: Date) => now.toISOString().slice(0, 10);

export function cityDistance(city: CityKey) {
  const c = CITY_DEFS[city];
  return Math.max(Math.abs(c.x), Math.abs(c.y));
}

/** Today's tasks at this city's Guild Hall (the same for everyone). */
export function guildTasks(city: CityKey, day: string): GuildTask[] {
  const dist = Math.max(10, cityDistance(city));
  const zone = (WILD_ZONES.find((z) => dist <= z.upTo) ?? WILD_ZONES[WILD_ZONES.length - 1]).monsters;
  const tier = dist < 50 ? 0 : dist < 110 ? 1 : dist < 200 ? 2 : 3;
  const tasks: GuildTask[] = [];
  for (let i = 0; i < GUILD.tasksPerDay; i++) {
    const h = hash(`${day}:${city}:${i}`);
    const id = `${day}:${city}:${i}`;
    const prize = i === 2 ? PRIZES[h % PRIZES.length] : undefined;
    if (i === 1) {
      const item = BRING[tier][h % BRING[tier].length];
      const need = 3 + (h % 6);
      const price = ITEMS[item].price;
      tasks.push({ id, city, kind: "bring", item, need, gold: price * need * GUILD.bringGoldFactor, xp: price * need * GUILD.bringXpFactor, prize });
    } else {
      const monster = zone[h % zone.length];
      const need = (i === 0 ? 4 : 8) + (h % 5);
      const m = MONSTERS[monster];
      tasks.push({ id, city, kind: "hunt", monster, need, xp: Math.round(m.xp * need * GUILD.huntXpFactor), gold: m.gold[1] * need, prize });
    }
  }
  return tasks;
}

export function taskText(t: GuildTask) {
  return t.kind === "hunt" ? `Hunt ${t.need} ${MONSTERS[t.monster!].name} around ${CITY_DEFS[t.city].name}` : `Bring ${t.need} ${ITEMS[t.item!].name}`;
}
