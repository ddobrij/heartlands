"use client";

// A house along the city wall: buy it, rest, keep things in the chest, give keys, let rooms, sell.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { HOUSE, isHousePlot } from "@/content/houses";
import { CITY_DEFS, type CityKey } from "@/content/world";
import type { CharacterView } from "@/server/game/character-view";
import { cityOf, formatCoords } from "@/server/game/world";
import { getJson } from "./lib/api";
import { GearShelf, StackPicker } from "./city";
import { Act, Btn, Divider, Menu } from "./ui";

type ActFn = (url: string, body?: unknown) => Promise<boolean>;

export type HouseData = {
  here: {
    city: CityKey;
    x: number;
    y: number;
    price: number;
    owner: { name: string; mine: boolean } | null;
    name: string | null;
    level: number;
    rentPrice: number;
    salePrice: number;
    upgradeCost: number | null;
    sellBack: number | null;
    chestSize: number;
    chest: { key: string; name: string; quantity: number }[] | null;
    chestGear: CharacterView["bankGear"] | null;
    keys: { name: string; until: string | null }[] | null;
    myKey: { until: string | null } | null;
    freeKeys: number;
    freeRooms: number;
  } | null;
  taken: { x: number; y: number; mine: boolean }[];
  mine: {
    id: string;
    city: CityKey;
    x: number;
    y: number;
    name: string | null;
    level: number;
  }[];
  keys: {
    city: CityKey;
    x: number;
    y: number;
    name: string | null;
    owner: string;
    until: string | null;
  }[];
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });

/** `at` keeps answers for different spots apart (they all refresh together under ["house"]). */
export function useHouses(enabled = true, at = "home", staleTime = 0) {
  return useQuery({
    queryKey: ["house", at],
    queryFn: () => getJson<HouseData>("/api/house"),
    enabled,
    staleTime,
  });
}

function Field({
  value,
  onChange,
  placeholder,
  numeric,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  numeric?: boolean;
}) {
  return (
    <input
      inputMode={numeric ? "numeric" : "text"}
      className="w-40 border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100 placeholder:text-zinc-600"
      value={value}
      placeholder={placeholder}
      onChange={(e) =>
        onChange(
          numeric
            ? e.target.value.replace(/\D/g, "").slice(0, 8)
            : e.target.value.slice(0, 30),
        )
      }
    />
  );
}

/** Shown on a house plot (the outer ring of a city). */
export function HousePanel({
  c,
  busy,
  act,
  inside,
  onEnter,
}: {
  c: CharacterView;
  busy: boolean;
  act: ActFn;
  inside: boolean;
  onEnter: () => void;
}) {
  const onPlot = c.inCity && !c.insideMine && isHousePlot(cityOf(c), c.x, c.y);
  const queryClient = useQueryClient();
  const { data } = useHouses(onPlot, `${c.city}:${c.x}:${c.y}`);
  const [name, setName] = useState("");
  const [guest, setGuest] = useState("");
  const [rent, setRent] = useState("");
  const [sale, setSale] = useState("");
  const [sure, setSure] = useState(false);
  if (!onPlot) return null;
  const doAct = async (body: unknown) => {
    const ok = await act("/api/house", body);
    queryClient.invalidateQueries({ queryKey: ["house"] });
    return ok;
  };
  const h =
    data?.here && data.here.x === c.x && data.here.y === c.y ? data.here : null;
  if (!h) return null;
  const mine = h.owner?.mine === true;
  const held = (h.chest?.reduce((s, i) => s + i.quantity, 0) ?? 0) + (h.chestGear?.length ?? 0);
  const canEnter = mine || h.myKey !== null;
  const enter = canEnter && !inside && (
    <Btn onClick={onEnter} disabled={busy} tone="go" className="px-3 py-1">
      ⌂ Go into the house
    </Btn>
  );

  return (
    <div className="flex flex-col gap-3 rounded border border-amber-800 p-2 text-sm">
      <p className="font-bold text-amber-200">
        ⌂{" "}
        {h.name ? (
          <span data-notr>{h.name}</span>
        ) : (
          <span>{h.owner ? `${h.owner.name}'s house` : "An empty house"}</span>
        )}
      </p>

      {!h.owner && (
        <>
          <p className="text-zinc-400">
            Nobody lives here. A house of your own: free rest, a chest for{" "}
            {HOUSE.chestPerLevel} things, keys for friends, rooms to let.
          </p>
          <Btn
            onClick={() => doAct({ action: "buy" })}
            disabled={busy || c.gold < h.price}
            tone="gold"
            className="px-3 py-1"
          >
            Buy the house ({h.price.toLocaleString("en")} gold)
          </Btn>
          <p className="text-xs text-zinc-500">
            A hero owns only one house. You have {c.gold.toLocaleString("en")}{" "}
            gold.
          </p>
        </>
      )}

      {h.owner && !mine && (
        <>
          <p className="text-zinc-400">
            Owner: <span className="text-zinc-200">{h.owner.name}</span> · level{" "}
            {h.level}
          </p>
          {h.myKey ? (
            <>
              <p className="text-emerald-300">
                {h.myKey.until
                  ? `You rent a room until ${day(h.myKey.until)}.`
                  : "You hold a key from the owner."}
              </p>
              {enter}
              {inside && (
                <Btn
                  onClick={() => doAct({ action: "rest" })}
                  disabled={busy}
                  tone="go"
                  className="px-3 py-1"
                >
                  Rest here (free)
                </Btn>
              )}
            </>
          ) : (
            <p className="text-zinc-500">The door is locked.</p>
          )}
          {inside && h.chest && (
            <>
              <p className="font-bold">Chest</p>
              <p className="text-xs text-zinc-500">
                {held} / {h.chestSize}{" "}
                things. Your key opens it too.
              </p>
              <StackPicker
                level={c.level}
                stacks={h.chest}
                action="Take"
                busy={busy}
                empty="The chest is empty."
                onDo={(item, quantity) =>
                  doAct({ action: "take", item, quantity })
                }
              />
              <p className="text-zinc-500">From your bag:</p>
              <StackPicker
                level={c.level}
                stacks={c.items}
                action="Put away"
                busy={busy}
                empty="Your bag is empty."
                onDo={(item, quantity) =>
                  doAct({ action: "put", item, quantity })
                }
              />
              {c.items.length > 0 && (
                <Act onClick={() => doAct({ action: "put_all" })} disabled={busy}>
                  » Put everything from the bag into the chest
                </Act>
              )}
              <GearShelf
                c={c}
                stored={h.chestGear ?? []}
                busy={busy}
                place="chest"
                onTake={(gearId) => doAct({ action: "take_gear", gearId })}
                onPut={(gearId) => doAct({ action: "put_gear", gearId })}
              />
            </>
          )}
          {h.rentPrice > 0 && (h.myKey?.until || !h.myKey) && (
            <Btn
              onClick={() => doAct({ action: "rent" })}
              disabled={
                busy || c.gold < h.rentPrice || (!h.myKey && h.freeRooms <= 0)
              }
              className="px-3 py-1"
            >
              {h.myKey ? "Stay one more week" : "Rent a room for a week"} (
              {h.rentPrice.toLocaleString("en")} gold)
            </Btn>
          )}
          {h.rentPrice > 0 && !h.myKey && h.freeRooms <= 0 && (
            <p className="text-xs text-zinc-500">Every room is taken.</p>
          )}
          {h.salePrice > 0 && (
            <Btn
              onClick={() => doAct({ action: "buy" })}
              disabled={busy || c.gold < h.salePrice}
              tone="gold"
              className="px-3 py-1"
            >
              Buy the house ({h.salePrice.toLocaleString("en")} gold)
            </Btn>
          )}
        </>
      )}

      {mine && !inside && (
        <>
          <p className="text-zinc-400">
            Your house · level {h.level} of {HOUSE.maxLevel}
          </p>
          {enter}
        </>
      )}

      {mine && inside && (
        <>
          <p className="text-zinc-400">
            Your house · level {h.level} of {HOUSE.maxLevel}
          </p>
          <Btn
            onClick={() => doAct({ action: "rest" })}
            disabled={busy}
            tone="go"
            className="px-3 py-1"
          >
            Sleep in your own bed (free)
          </Btn>

          <Divider />
          <p className="font-bold">Chest</p>
          <p className="text-xs text-zinc-500">
            {held} / {h.chestSize} things. You and friends with a key open it.
          </p>
          <StackPicker
            level={c.level}
            stacks={h.chest ?? []}
            action="Take"
            busy={busy}
            empty="The chest is empty."
            onDo={(item, quantity) => doAct({ action: "take", item, quantity })}
          />
          <p className="text-zinc-500">From your bag:</p>
          <StackPicker
            level={c.level}
            stacks={c.items}
            action="Put away"
            busy={busy}
            empty="Your bag is empty."
            onDo={(item, quantity) => doAct({ action: "put", item, quantity })}
          />
          {c.items.length > 0 && (
            <Act onClick={() => doAct({ action: "put_all" })} disabled={busy}>
              » Put everything from the bag into the chest
            </Act>
          )}
          <GearShelf
            c={c}
            stored={h.chestGear ?? []}
            busy={busy}
            place="chest"
            onTake={(gearId) => doAct({ action: "take_gear", gearId })}
            onPut={(gearId) => doAct({ action: "put_gear", gearId })}
          />

          <Divider />
          <p className="font-bold">Keys</p>
          <p className="text-xs text-zinc-500">
            Friends with a key rest here for free and open the chest. Tenants
            only rest; the chest stays shut to them. At most {HOUSE.maxKeys}{" "}
            friends and {HOUSE.maxTenants} tenants.
          </p>
          {h.keys?.length ? (
            h.keys.map((k) => (
              <p key={k.name}>
                🔑 {k.name}{" "}
                <span className="text-zinc-500">
                  {k.until ? `· rents until ${day(k.until)}` : "· friend"}
                </span>{" "}
                <Act
                  onClick={() => doAct({ action: "take_key", name: k.name })}
                  disabled={busy}
                >
                  » Take back
                </Act>
              </p>
            ))
          ) : (
            <p className="text-zinc-500">Nobody has a key.</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Field
              value={guest}
              onChange={setGuest}
              placeholder="Hero's name"
            />
            <Act
              onClick={async () =>
                (await doAct({ action: "give_key", name: guest })) &&
                setGuest("")
              }
              disabled={busy || !guest.trim() || h.freeKeys <= 0}
            >
              » Give a key
            </Act>
          </div>

          <Divider />
          <p className="font-bold">Rooms to let</p>
          <p className="text-xs text-zinc-500">
            {h.rentPrice > 0
              ? `A week costs ${h.rentPrice.toLocaleString("en")} gold; the gold comes to you by letter.`
              : "You do not let rooms."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Field
              value={rent}
              onChange={setRent}
              placeholder="Gold a week"
              numeric
            />
            <Act
              onClick={() =>
                doAct({ action: "rent_price", price: Number(rent || 0) })
              }
              disabled={busy}
            >
              » {Number(rent || 0) > 0 ? "Set the price" : "Stop letting"}
            </Act>
          </div>

          <Divider />
          <p className="font-bold">The house</p>
          <div className="flex flex-wrap items-center gap-2">
            <Field
              value={name}
              onChange={setName}
              placeholder="A sign over the door"
            />
            <Act
              onClick={async () =>
                (await doAct({ action: "name", name })) && setName("")
              }
              disabled={busy || name.trim().length < HOUSE.nameMin}
            >
              » Hang the sign
            </Act>
          </div>
          {h.upgradeCost !== null && (
            <Act
              onClick={() => doAct({ action: "upgrade" })}
              disabled={busy || c.gold < h.upgradeCost}
            >
              » Add a floor: level {h.level + 1}, chest for{" "}
              {(h.level + 1) * HOUSE.chestPerLevel} things (
              {h.upgradeCost.toLocaleString("en")} gold)
            </Act>
          )}
          <p className="text-xs text-zinc-500">
            {h.salePrice > 0
              ? `For sale for ${h.salePrice.toLocaleString("en")} gold. Any hero who comes here can buy it.`
              : "Not for sale. To sell, empty the chest first."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Field
              value={sale}
              onChange={setSale}
              placeholder="Asking price"
              numeric
            />
            <Act
              onClick={() =>
                doAct({ action: "sale_price", price: Number(sale || 0) })
              }
              disabled={busy}
            >
              »{" "}
              {Number(sale || 0) > 0
                ? "Put up for sale"
                : "Take off the market"}
            </Act>
          </div>
          {h.sellBack !== null &&
            (sure ? (
              <p>
                <span className="text-rose-300">
                  Sure? The house goes back to the city.{" "}
                </span>
                <Act
                  onClick={async () =>
                    (await doAct({ action: "sell" })) && setSure(false)
                  }
                  disabled={busy}
                >
                  » Yes, sell
                </Act>{" "}
                <Act onClick={() => setSure(false)}>» No</Act>
              </p>
            ) : (
              <Act onClick={() => setSure(true)} disabled={busy || held > 0}>
                » Sell to the city now for {h.sellBack.toLocaleString("en")}{" "}
                gold
              </Act>
            ))}
        </>
      )}
    </div>
  );
}

/** Your houses and keys, with the road home (on the Teleport screen). */
export function HomeRoads({
  c,
  busy,
  act,
}: {
  c: CharacterView;
  busy: boolean;
  act: ActFn;
}) {
  const { data } = useHouses(true, "home");
  if (!data || (data.mine.length === 0 && data.keys.length === 0)) {
    return (
      <p className="text-sm text-zinc-500">
        Houses line the walls of every city. Buy one to rest for free and to
        travel home in a blink.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-bold">Your houses</h2>
      <Menu>
        {data.mine.map((h) => (
          <Act
            key={h.id}
            onClick={() => act("/api/house", { action: "home", id: h.id })}
            disabled={busy || c.stamina < HOUSE.homeStamina || !!c.insideMine}
          >
            » ⌂ Home: {h.name ?? CITY_DEFS[h.city].name}{" "}
            <span className="text-zinc-500">
              [{CITY_DEFS[h.city].name}, {formatCoords(h.x, h.y)}] · level{" "}
              {h.level}
            </span>
          </Act>
        ))}
      </Menu>
      {data.keys.map((k) => (
        <p key={`${k.city}${k.x}${k.y}`} className="text-sm text-zinc-400">
          🔑 {k.name ?? `${k.owner}'s house`}{" "}
          <span className="text-zinc-500">
            [{CITY_DEFS[k.city].name}, {formatCoords(k.x, k.y)}]
            {k.until ? ` · until ${day(k.until)}` : ""}
          </span>
        </p>
      ))}
    </div>
  );
}
