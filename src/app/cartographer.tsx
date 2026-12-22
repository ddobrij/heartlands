"use client";

// The Cartographer: a desk by candlelight, a chart of the realm to pick a city's map from,
// and the scrap of today's treasure map. Tap a city on the chart or in the list: its map
// unfolds right there, with the way, the price and one Buy button.

import { useState } from "react";
import { TREASURE_MAP, TREASURE_MAPS } from "@/content/treasure";
import { CAPITAL, CITY_DEFS, TELEPORT_STAMINA, isCityKey, type CityKey } from "@/content/world";
import { cityOf, formatCoords } from "@/server/game/world";
import { CityIcon } from "./city-icon";
import type { Props } from "./city";
import { Desk, INK, Parchment, RealmDrawing, TreasureScrap } from "./map-art";
import { Icon } from "./ui";

/** Nearest first; the capital needs no map. */
const FOR_SALE = (Object.keys(CITY_DEFS) as CityKey[])
  .filter((k) => k !== CAPITAL)
  .sort((a, b) => reach(CITY_DEFS[a]) - reach(CITY_DEFS[b]));
/** In pairs, so an opened map unfolds right under its own row. */
const ROWS = Array.from({ length: Math.ceil(FOR_SALE.length / 2) }, (_, i) => FOR_SALE.slice(i * 2, i * 2 + 2));

/** Where a city's name stands on the chart, so that no two names meet. */
const NAME_ABOVE: CityKey[] = ["elmswatch", "greyhollow", "duskmoor"];
const NAME_SIDE: Partial<Record<CityKey, string>> = { duskmoor: "left-0.5", ironreach: "right-0.5" };

/** A city whose map is not bought yet: faded, like an old pencil sketch. */
const NOT_BOUGHT = { filter: "grayscale(1) sepia(0.45)", opacity: 0.6 };

const HAND = { fontFamily: "Georgia, 'Noto Serif', 'Times New Roman', serif" };

function reach(p: { x: number; y: number }) {
  return Math.max(Math.abs(p.x), Math.abs(p.y));
}

const gold = (n: number) => n.toLocaleString("en");

function Price({ value, poor = false }: { value: number; poor?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap tabular-nums ${poor ? "text-zinc-500" : "text-amber-300"}`}>
      <Icon name="two-coins" size="1em" />
      <span>{gold(value)}</span>
    </span>
  );
}

function Heading({ title, note }: { title: string; note: string }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 font-bold text-sky-200">
        <span>{title}</span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-amber-500/60 to-transparent" />
      </h3>
      <p className="text-xs text-zinc-400">{note}</p>
    </div>
  );
}

function Buy({ price, purse, busy, label, onBuy }: { price: number; purse: number; busy: boolean; label: string; onBuy: () => void }) {
  const poor = purse < price;
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={busy || poor}
        onClick={onBuy}
        className="flex min-h-11 w-full flex-wrap items-center justify-center gap-x-2 rounded-lg border border-amber-500 bg-amber-950 px-3 py-2 font-bold text-amber-200 transition active:scale-[0.98] disabled:opacity-45"
      >
        <span>{label}</span>
        <Price value={price} />
      </button>
      {poor && <p className="text-center text-sm text-rose-300">{`You are ${gold(price - purse)} gold short.`}</p>}
    </div>
  );
}

export function Cartographer({ c, busy, act, messages }: Props) {
  const here = cityOf(c);
  const [open, setOpen] = useState<{ city: CityKey; at: "chart" | "list" } | null>(null);
  /** Where the last answer belongs: the treasure map, a city's map, or nowhere yet. */
  const [asked, setAsked] = useState<"treasure" | CityKey | "gone" | null>(null);

  const owns = (k: CityKey) => k === CAPITAL || c.travelMaps.includes(k);
  const owned = FOR_SALE.filter(owns).length;
  const treasure = TREASURE_MAPS[here];

  const pick = (city: CityKey, at: "chart" | "list") => {
    setOpen(open?.city === city && open.at === at ? null : { city, at });
    // An old answer goes away with its map.
    if (asked !== null) setAsked("gone");
  };

  /** One city's map, unfolded. */
  const panel = (k: CityKey) => {
    const city = CITY_DEFS[k];
    const steps = reach({ x: city.x - CITY_DEFS[here].x, y: city.y - CITY_DEFS[here].y });
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-sky-600/60 bg-gradient-to-b from-sky-950/80 to-zinc-950/40 p-3">
        <div>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="flex items-center gap-2 font-bold text-zinc-100">
              <CityIcon city={k} size={30} />
              <span>{city.name}</span>
            </span>
            <span className="text-xs text-zinc-400 tabular-nums">[{formatCoords(city.x, city.y)}]</span>
          </p>
          {k === here ? (
            <p className="text-sm text-zinc-300">You are in this city now.</p>
          ) : (
            <p className="text-sm text-zinc-300">{`On foot from here: ${steps} steps. By map: ${TELEPORT_STAMINA} stamina.`}</p>
          )}
        </div>
        {k === CAPITAL ? (
          <p className="text-sm text-emerald-400">Every hero knows the way to the capital.</p>
        ) : owns(k) ? (
          <p className="text-sm text-emerald-400">✓ This map is yours. Use it under Teleport.</p>
        ) : (
          <Buy
            label="Buy the map"
            price={city.mapPrice}
            purse={c.gold}
            busy={busy}
            onBuy={() => {
              setAsked(k);
              void act("/api/cartographer", { city: k });
            }}
          />
        )}
        {asked === k && messages}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="overflow-hidden rounded-xl border border-sky-800/60 bg-gradient-to-b from-sky-950/70 to-zinc-950/30">
        <Desk />
        <div className="flex flex-col gap-1.5 p-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold text-sky-100">Cartographer</h2>
            <span title="Your gold">
              <Price value={c.gold} />
            </span>
          </div>
          <p className="text-sm text-zinc-300 italic">The quill scratches, the candle gutters, and a new shore dries on the paper.</p>
        </div>
      </header>
      {asked === null && messages}

      <section className="flex flex-col gap-3">
        <Heading title="Treasure map" note="One a day, for whoever buys it first." />
        <Parchment edge={1} className="px-4 pt-3 pb-4">
          <TreasureScrap sold={!c.treasureMapForSale} />
          {!c.treasureMapForSale && (
            <span
              className="absolute top-12 left-1/2 -translate-x-1/2 -rotate-12 rounded border-[3px] border-double px-3 py-0.5 text-xl font-bold tracking-widest uppercase"
              style={{ color: "#a3261b", borderColor: "#a3261b" }}
            >
              Sold
            </span>
          )}
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm" style={HAND}>
            <dt className="font-bold">Where</dt>
            <dd>{`${TREASURE_MAP.minSteps}–${TREASURE_MAP.maxSteps} steps from ${CITY_DEFS[here].name}`}</dd>
            <dt className="font-bold">In the chest</dt>
            <dd>{`${gold(Math.round(treasure.price * TREASURE_MAP.goldMin))}–${gold(Math.round(treasure.price * TREASURE_MAP.goldMax))} gold and one valuable thing`}</dd>
            <dt className="font-bold">Who digs</dt>
            <dd>{`Only the buyer, within ${TREASURE_MAP.days} days`}</dd>
          </dl>
        </Parchment>
        {c.treasureMapForSale ? (
          <Buy
            label="Buy the treasure map"
            price={treasure.price}
            purse={c.gold}
            busy={busy}
            onBuy={() => {
              setAsked("treasure");
              void act("/api/treasure-map");
            }}
          />
        ) : (
          <p className="text-center text-sm text-zinc-400">A new map comes within a day.</p>
        )}
        <p className="text-xs text-zinc-500">The farther the city, the richer the chest.</p>
        {asked === "treasure" && messages}
        {c.treasureMaps.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-amber-200">Your treasure maps</p>
            {c.treasureMaps.map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-lg border border-amber-700/60 bg-amber-950/30 px-3 py-2">
                <span aria-hidden className="text-2xl leading-none font-bold text-red-400">
                  ✕
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold text-zinc-100 tabular-nums">[{formatCoords(m.x, m.y)}]</span>
                  <span className="text-xs text-zinc-400">
                    {isCityKey(m.city) && <CityIcon city={m.city} className="mr-1" />}
                    <span>{isCityKey(m.city) ? CITY_DEFS[m.city].name : m.city}</span>
                    {" · "}
                    <span>{`until ${new Date(m.expiresAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}</span>
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <Heading title="City maps" note={`With a city's map you travel to its gate from anywhere for ${TELEPORT_STAMINA} stamina.`} />
        <Parchment className="aspect-square">
          <RealmDrawing from={CITY_DEFS[here]} to={open && open.city !== here ? CITY_DEFS[open.city] : null} />
          <p className="absolute inset-x-0 top-[5%] text-center text-sm font-bold italic" style={HAND}>
            Map of the Heartlands
          </p>
          {(Object.keys(CITY_DEFS) as CityKey[]).map((k) => {
            const city = CITY_DEFS[k];
            const on = open?.city === k;
            return (
              <button
                key={k}
                type="button"
                aria-label={city.name}
                aria-pressed={on}
                onClick={() => pick(k, "chart")}
                className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
                style={{ left: `${(city.x + 300) / 6}%`, top: `${(300 - city.y) / 6}%`, color: INK, boxShadow: on ? "0 0 0 2px #a3261b" : undefined, background: on ? "#f7ebcb" : undefined }}
              >
                <CityIcon city={k} size={26} style={owns(k) ? undefined : NOT_BOUGHT} />
                {k === here && (
                  <span aria-hidden className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border border-white" style={{ background: "#a3261b" }} />
                )}
                <span
                  className={`absolute text-[11px] leading-none whitespace-nowrap italic ${owns(k) ? "font-bold" : ""} ${NAME_ABOVE.includes(k) ? "bottom-full mb-0.5" : "top-full mt-0.5"} ${NAME_SIDE[k] ?? "left-1/2 -translate-x-1/2"}`}
                  style={{ ...HAND, textShadow: "0 0 3px #f0dfb6, 0 0 3px #f0dfb6, 0 0 5px #f0dfb6" }}
                >
                  {city.name}
                </span>
              </button>
            );
          })}
        </Parchment>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full border border-white" style={{ background: "#a3261b" }} />
            <span>You are here</span>
          </span>
          <span className="flex items-center gap-1.5">
            <CityIcon city="elmswatch" size={20} />
            <span>Map is yours</span>
          </span>
          <span className="flex items-center gap-1.5">
            <CityIcon city="elmswatch" size={20} style={NOT_BOUGHT} />
            <span>Not bought yet</span>
          </span>
        </div>
        {open?.at === "chart" ? panel(open.city) : <p className="text-sm text-sky-300">Tap a city on the map.</p>}

        <p className="mt-1 text-sm font-bold text-zinc-200">{`City maps collected: ${owned} of ${FOR_SALE.length}`}</p>
        <div aria-hidden className="-mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full rounded-full bg-amber-400" style={{ width: `${(owned / FOR_SALE.length) * 100}%` }} />
        </div>
        <div className="flex flex-col gap-2">
          {ROWS.map((row) => (
            <div key={row[0]} className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                {row.map((k) => {
                  const on = open?.at === "list" && open.city === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-expanded={on}
                      onClick={() => pick(k, "list")}
                      className={`flex flex-col gap-0.5 rounded-lg border p-2.5 text-left text-xs transition active:scale-[0.98] ${
                        on ? "border-amber-400 bg-sky-950/80" : "border-sky-900/60 bg-sky-950/25 hover:border-sky-600"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-[13px] leading-tight font-bold text-zinc-100">
                        <CityIcon city={k} size={26} />
                        <span>{CITY_DEFS[k].name}</span>
                      </span>
                      <span className="text-zinc-500 tabular-nums">[{formatCoords(CITY_DEFS[k].x, CITY_DEFS[k].y)}]</span>
                      <span className="mt-auto pt-0.5 text-[13px]">
                        {owns(k) ? <span className="text-emerald-400">✓ bought</span> : <Price value={CITY_DEFS[k].mapPrice} poor={c.gold < CITY_DEFS[k].mapPrice} />}
                      </span>
                    </button>
                  );
                })}
              </div>
              {open?.at === "list" && row.includes(open.city) && panel(open.city)}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
