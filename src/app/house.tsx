"use client";

// A house along the city wall: buy it, rest, keep things in the chest, give keys, let rooms, sell.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { HOUSE, isHousePlot } from "@/content/houses";
import { CITY_DEFS, type CityKey } from "@/content/world";
import type { CharacterView } from "@/server/game/character-view";
import { cityOf, formatCoords } from "@/server/game/world";
import { CityIcon } from "./city-icon";
import { getJson } from "./lib/api";
import { WornNote } from "./city";
import { HeroNameField } from "./hero-name-field";
import { HouseChat } from "./house-chat";
import { Storage, type StoredItem } from "./storage";
import { Act, Btn, Input, Menu, Section } from "./ui";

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
    chest: StoredItem[] | null;
    chestGear: CharacterView["bankGear"] | null;
    chestElixirs: CharacterView["elixirs"] | null;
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
    id: string;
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

/** Level pips: ●●●○○ */
function Floors({ level }: { level: number }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {Array.from({ length: HOUSE.maxLevel }, (_, i) => (
        <span key={i} className={`h-2.5 w-5 rounded-sm ${i < level ? "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.5)]" : "bg-zinc-700"}`} />
      ))}
    </span>
  );
}

/** A text box with its button on one row. */
function Row({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2">{children}</div>;
}

/** Shown on a house plot (the outer ring of a city). */
export function HousePanel({
  c,
  busy,
  act,
  inside,
  messages,
  onEnter,
}: {
  c: CharacterView;
  busy: boolean;
  act: ActFn;
  inside: boolean;
  messages: ReactNode;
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
    await queryClient.invalidateQueries({ queryKey: ["house"] });
    return ok;
  };
  const h = data?.here && data.here.x === c.x && data.here.y === c.y ? data.here : null;
  if (!h) return null;
  const mine = h.owner?.mine === true;
  const held = (h.chest?.reduce((s, i) => s + i.quantity, 0) ?? 0) + (h.chestGear?.length ?? 0) + (h.chestElixirs?.reduce((s, e) => s + e.quantity, 0) ?? 0);
  const canEnter = mine || h.myKey !== null;
  const gold = (n: number) => n.toLocaleString("en");
  const enter = canEnter && !inside && (
    <Btn onClick={onEnter} disabled={busy} tone="go" className="w-full py-3 text-lg">
      ⌂ Go into the house
    </Btn>
  );
  const chest = (opens: string) => (
    <Section icon="🧰" title="Chest" note={opens}>
      <Storage
        c={c}
        busy={busy}
        kept={{ items: h.chest ?? [], gear: h.chestGear ?? [], elixirs: h.chestElixirs ?? [] }}
        keptTitle="In the chest"
        keptWhere="in the chest"
        putLabel="Put away"
        emptyKept="The chest is empty."
        capacity={{ used: held, size: h.chestSize }}
        defaultSort="level"
        take={{
          item: (item, quantity) => doAct({ action: "take", item, quantity }),
          gear: (gearId) => doAct({ action: "take_gear", gearId }),
          elixir: (id, quantity) => doAct({ id, quantity, action: "take_elixir" }),
        }}
        put={{
          item: (item, quantity) => doAct({ action: "put", item, quantity }),
          gear: (gearId) => doAct({ action: "put_gear", gearId }),
          elixir: (id, quantity) => doAct({ id, quantity, action: "put_elixir" }),
        }}
        many={(toBag, things) => doAct({ action: toBag ? "take_many" : "put_many", things })}
        answer={messages}
        bagFooter={
          <>
            {c.items.length > 0 && (
              <Btn onClick={() => doAct({ action: "put_all" })} disabled={busy} className="w-full">
                <span aria-hidden>📥</span> <span>Put everything from the bag into the chest</span>
              </Btn>
            )}
            <WornNote c={c} />
          </>
        }
      />
    </Section>
  );

  const talk = <HouseChat hero={c.name} place={`${h.city}:${h.x}:${h.y}`} busy={busy} act={act} />;

  return (
    <div className="flex flex-col gap-3 text-sm">
      {/* The house itself: its sign, owner and floors. */}
      <div className="flex flex-col gap-2 rounded-lg border border-amber-700/70 bg-gradient-to-br from-amber-950/70 via-zinc-950 to-zinc-950 p-3">
        <p className="flex items-center gap-2 text-lg font-bold text-amber-200">
          <span aria-hidden>🏠</span>
          {h.name ? <span data-notr>{h.name}</span> : <span>{h.owner ? `${h.owner.name}'s house` : "An empty house"}</span>}
        </p>
        {h.owner && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-400">
            <Floors level={h.level} />
            {mine ? <span>{`Your house · level ${h.level} of ${HOUSE.maxLevel}`}</span> : <span>{`Owner: ${h.owner.name} · level ${h.level}`}</span>}
          </div>
        )}
        {!h.owner && (
          <p className="text-zinc-400">
            Nobody lives here. A house of your own: free rest, a chest for {HOUSE.chestPerLevel} things, keys for friends, rooms to let.
          </p>
        )}
      </div>

      {!h.owner && (
        <>
          <Btn onClick={() => doAct({ action: "buy" })} disabled={busy || c.gold < h.price} tone="gold" className="w-full py-3 text-lg">
            🔑 Buy the house ({gold(h.price)} gold)
          </Btn>
          <p className="text-xs text-zinc-500">A hero owns only one house. You have {gold(c.gold)} gold.</p>
        </>
      )}

      {h.owner && !mine && (
        <>
          {h.myKey ? (
            <p className="rounded border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-emerald-300">
              {h.myKey.until ? `You rent a room until ${day(h.myKey.until)}.` : "You hold a key from the owner."}
            </p>
          ) : (
            <p className="rounded border border-zinc-700 px-3 py-2 text-zinc-500">🔒 The door is locked.</p>
          )}
          {enter}
          {inside && h.myKey && (
            <Btn onClick={() => doAct({ action: "rest" })} disabled={busy} tone="go" className="w-full py-3 text-lg">
              🛏 Rest here (free)
            </Btn>
          )}
          {inside && h.myKey && talk}
          {inside && h.chest && chest("Your key opens it too.")}
          {h.rentPrice > 0 && (h.myKey?.until || !h.myKey) && (
            <Btn
              onClick={() => doAct({ action: "rent" })}
              disabled={busy || c.gold < h.rentPrice || (!h.myKey && h.freeRooms <= 0)}
              className="w-full"
            >
              🛏 {h.myKey ? "Stay one more week" : "Rent a room for a week"} ({gold(h.rentPrice)} gold)
            </Btn>
          )}
          {h.rentPrice > 0 && !h.myKey && h.freeRooms <= 0 && <p className="text-xs text-zinc-500">Every room is taken.</p>}
          {h.salePrice > 0 && (
            <Btn onClick={() => doAct({ action: "buy" })} disabled={busy || c.gold < h.salePrice} tone="gold" className="w-full">
              🔑 Buy the house ({gold(h.salePrice)} gold)
            </Btn>
          )}
        </>
      )}

      {mine && !inside && enter}

      {mine && inside && (
        <>
          <Btn onClick={() => doAct({ action: "rest" })} disabled={busy} tone="go" className="w-full py-3 text-lg">
            🛏 Sleep in your own bed (free)
          </Btn>

          {talk}

          {chest("You and friends with a key open it.")}

          {/* Growing the house: what the next floor gives and costs. */}
          <Section icon="⬆" title="Upgrade the house" tone="gold">
            {h.upgradeCost !== null ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded border border-zinc-700 bg-zinc-950/60 p-2">
                    <p className="text-xs text-zinc-500">Now</p>
                    <p className="font-bold text-zinc-200">Level {h.level}</p>
                    <p className="text-xs text-zinc-400">Chest: {gold(h.chestSize)}</p>
                  </div>
                  <div className="rounded border border-amber-600 bg-amber-950/40 p-2">
                    <p className="text-xs text-amber-500">After</p>
                    <p className="font-bold text-amber-200">Level {h.level + 1}</p>
                    <p className="text-xs text-amber-300">Chest: {gold((h.level + 1) * HOUSE.chestPerLevel)}</p>
                  </div>
                </div>
                <Btn onClick={() => doAct({ action: "upgrade" })} disabled={busy || c.gold < h.upgradeCost} tone="gold" className="w-full py-3 text-lg">
                  <span aria-hidden>⬆</span> <span>Add a floor ({gold(h.upgradeCost)} gold)</span>
                </Btn>
                {c.gold < h.upgradeCost && <p className="text-xs text-zinc-500">You have {gold(c.gold)} gold.</p>}
              </>
            ) : (
              <p className="text-amber-200"><span aria-hidden>★</span> <span>The house has every floor it can have.</span></p>
            )}
          </Section>

          <Section
            icon="🔑"
            title="Keys"
            note={`Friends with a key rest here for free and open the chest. Tenants only rest; the chest stays shut to them. At most ${HOUSE.maxKeys} friends and ${HOUSE.maxTenants} tenants.`}
          >
            {h.keys?.length ? (
              <ul className="flex flex-col gap-1.5">
                {h.keys.map((k) => (
                  <li key={k.name} className="flex items-center justify-between gap-2 rounded border border-zinc-700 bg-zinc-950/50 px-3 py-1.5">
                    <span>
                      <span data-notr>{k.name}</span> <span className="text-zinc-500">{k.until ? `· rents until ${day(k.until)}` : "· friend"}</span>
                    </span>
                    <Btn onClick={() => doAct({ action: "take_key", name: k.name })} disabled={busy} tone="danger" className="px-2 py-1 text-xs">
                      Take back
                    </Btn>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-zinc-500">Nobody has a key.</p>
            )}
            <Row>
              <HeroNameField value={guest} onChange={setGuest} className="min-w-0 flex-1" />
              <Btn
                onClick={async () => (await doAct({ action: "give_key", name: guest })) && setGuest("")}
                disabled={busy || !guest.trim() || h.freeKeys <= 0}
                tone="go"
              >
                Give a key
              </Btn>
            </Row>
          </Section>

          <Section
            icon="🛏"
            title="Rooms to let"
            note={h.rentPrice > 0 ? `A week costs ${gold(h.rentPrice)} gold; the gold comes to you by letter.` : "You do not let rooms."}
          >
            <Row>
              <Input value={rent} onChange={setRent} placeholder="Gold a week" numeric max={8} />
              <Btn onClick={() => doAct({ action: "rent_price", price: Number(rent || 0) })} disabled={busy}>
                {Number(rent || 0) > 0 ? "Set the price" : "Stop letting"}
              </Btn>
            </Row>
          </Section>

          <Section icon="🪧" title="A sign over the door">
            <Row>
              <Input value={name} onChange={setName} placeholder="A sign over the door" />
              <Btn onClick={async () => (await doAct({ action: "name", name })) && setName("")} disabled={busy || name.trim().length < HOUSE.nameMin}>
                Hang the sign
              </Btn>
            </Row>
          </Section>

          <Section
            icon="💰"
            title="Sell the house"
            tone="danger"
            note={h.salePrice > 0 ? `For sale for ${gold(h.salePrice)} gold. Any hero who comes here can buy it.` : "Not for sale. To sell, empty the chest first."}
          >
            <Row>
              <Input value={sale} onChange={setSale} placeholder="Asking price" numeric max={8} />
              <Btn onClick={() => doAct({ action: "sale_price", price: Number(sale || 0) })} disabled={busy} tone="gold">
                {Number(sale || 0) > 0 ? "Put up for sale" : "Take off the market"}
              </Btn>
            </Row>
            {h.sellBack !== null &&
              (sure ? (
                <div className="flex flex-col gap-2 rounded border border-rose-700 bg-rose-950/40 p-2">
                  <p className="text-rose-300">Sure? The house goes back to the city.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Btn onClick={async () => (await doAct({ action: "sell" })) && setSure(false)} disabled={busy} tone="danger">
                      Yes, sell
                    </Btn>
                    <Btn onClick={() => setSure(false)}>No</Btn>
                  </div>
                </div>
              ) : (
                <Btn onClick={() => setSure(true)} disabled={busy || held > 0} tone="danger" className="w-full">
                  Sell to the city now for {gold(h.sellBack)} gold
                </Btn>
              ))}
          </Section>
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
            <CityIcon city={h.city} size="1.9em" />» ⌂ Home: {h.name ?? CITY_DEFS[h.city].name}{" "}
            <span className="text-zinc-500">
              [{CITY_DEFS[h.city].name}, {formatCoords(h.x, h.y)}] · level{" "}
              {h.level}
            </span>
          </Act>
        ))}
      </Menu>
      {data.keys.length > 0 && (
        <Menu>
          {data.keys.map((k) => (
            <Act
              key={k.id}
              onClick={() => act("/api/house", { action: "home", id: k.id })}
              disabled={busy || c.stamina < HOUSE.homeStamina || !!c.insideMine}
            >
              <CityIcon city={k.city} size="1.9em" />» 🔑 {k.name ?? `${k.owner}'s house`}{" "}
              <span className="text-zinc-500">
                [{CITY_DEFS[k.city].name}, {formatCoords(k.x, k.y)}]
                {k.until ? ` · until ${day(k.until)}` : ""}
              </span>
            </Act>
          ))}
        </Menu>
      )}
    </div>
  );
}
