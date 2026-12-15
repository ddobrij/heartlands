"use client";

// Screens of the city buildings: tavern, bank, pawnshop, market, post, shelter.

import { GearCard, ItemCard } from "./loot";
import { KindChips, useKindFilter } from "./kind-filter";
import { GEAR_KEY } from "@/content/item-kinds";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { CITY, DRINKS, type DrinkKey } from "@/content/city";
import type { ItemKey } from "@/content/items";
import type { BuildingKey } from "@/content/world";
import type { CharacterView } from "@/server/game/character-view";
import { gearPawnPrice, pawnPrice } from "@/server/game/city";
import { buildingName, cityOf, formatCoords } from "@/server/game/world";
import {
  CAPITAL,
  CITY_DEFS,
  TELEPORT_STAMINA,
  type CityKey,
} from "@/content/world";
import { getJson } from "./lib/api";
import { Alchemist } from "./alchemy";
import { Jeweller } from "./jeweller";
import { Auction } from "./auction";
import { GuildHall } from "./guild";
import { HerbShop } from "./herbshop";
import { HomeRoads } from "./house";
import { Field, when } from "./talk";
import { Act, Btn, ClanTag, Divider, Menu, Smileys } from "./ui";

type ActFn = (url: string, body?: unknown) => Promise<boolean>;
export type Props = {
  c: CharacterView;
  busy: boolean;
  act: ActFn;
  messages: ReactNode;
};

export function Building({ kind, ...props }: Props & { kind: BuildingKey }) {
  if (kind === "tavern") return <Tavern {...props} />;
  if (kind === "bank") return <Bank {...props} />;
  if (kind === "pawnshop") return <Pawnshop {...props} />;
  if (kind === "market") return <Market {...props} />;
  if (kind === "engraver") return <Engraver {...props} />;
  if (kind === "shelter") return <Shelter {...props} />;
  if (kind === "cartographer") return <Cartographer {...props} />;
  if (kind === "alchemist") return <Alchemist {...props} />;
  if (kind === "jeweller") return <Jeweller {...props} />;
  if (kind === "guild") return <GuildHall {...props} />;
  if (kind === "herbshop") return <HerbShop {...props} />;
  return null;
}

/** Number input that keeps a whole number ≥ 0. */
function Amount({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <input
      inputMode="numeric"
      className="w-24 border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100 placeholder:text-zinc-600"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 7))}
    />
  );
}

/** A list of stacks, each with an amount box and one action button. */
export function StackList({
  stacks,
  action,
  busy,
  empty,
  onDo,
  extra,
  level,
}: {
  stacks: { key: string; name: string; quantity: number }[];
  action: string;
  busy: boolean;
  empty: string;
  onDo: (key: string, quantity: number) => void;
  extra?: (key: string) => ReactNode;
  /** The hero's level: with it, tapping a name opens the thing's card. */
  level?: number;
}) {
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const filter = useKindFilter();
  if (stacks.length === 0) return <p className="text-zinc-500">{empty}</p>;
  return (
    <div className="flex flex-col gap-2">
      <KindChips keys={stacks.map((s) => s.key)} value={filter.kind} onChange={filter.setKind} />
      {filter.keep(stacks, (s) => s.key).map((s) => {
        const n = Number(amounts[s.key] || 1);
        return (
          <div
            key={s.key}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <span className="min-w-40">
              {level === undefined ? (
                s.name
              ) : (
                <button type="button" onClick={() => setOpen(open === s.key ? null : s.key)} className="text-left underline decoration-zinc-600 decoration-dotted underline-offset-2">
                  {s.name}
                </button>
              )}{" "}
              <span className="text-zinc-500">×{s.quantity}</span>
              {extra?.(s.key)}
            </span>
            <Amount
              value={amounts[s.key] ?? ""}
              onChange={(v) => setAmounts({ ...amounts, [s.key]: v })}
              placeholder="1"
            />
            <Act
              onClick={() => onDo(s.key, n)}
              disabled={busy || n < 1 || n > s.quantity}
            >
              » {action}
            </Act>
            {level !== undefined && open === s.key && (
              <div className="w-full">
                <ItemCard itemKey={s.key} level={level} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** One drop-down of stacks with an amount box, an "all" button and one action button — instead of a long list. */
export function StackPicker({
  stacks,
  action,
  busy,
  empty,
  onDo,
  level,
}: {
  stacks: { key: string; name: string; quantity: number }[];
  action: string;
  busy: boolean;
  empty: string;
  onDo: (key: string, quantity: number) => void;
  /** The hero's level: with it, an ⓘ button shows the chosen thing's card. */
  level?: number;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [info, setInfo] = useState(false);
  const [amount, setAmount] = useState("");
  const filter = useKindFilter();
  if (stacks.length === 0) return <p className="text-zinc-500">{empty}</p>;
  const all = stacks;
  stacks = filter.keep(all, (s) => s.key);
  const chosen = stacks.find((s) => s.key === picked) ?? stacks[0];
  const n = Number(amount || 1);
  return (
    <div className="flex flex-col gap-1.5">
      <KindChips
        keys={all.map((s) => s.key)}
        value={filter.kind}
        onChange={(k) => {
          filter.setKind(k);
          setAmount("");
        }}
      />
      <div className="flex items-center gap-2">
        <select
          value={chosen.key}
          onChange={(e) => {
            setPicked(e.target.value);
            setAmount("");
          }}
          aria-label="Choose a thing"
          className="min-w-0 flex-1 rounded border border-sky-800 bg-zinc-900 px-2 py-2 text-sky-300"
        >
          {stacks.map((s) => (
            <option key={s.key} value={s.key}>
              {`${s.name} ×${s.quantity}`}
            </option>
          ))}
        </select>
        {level !== undefined && (
          <button type="button" onClick={() => setInfo((v) => !v)} title="What is it?" className="rounded border border-sky-800 px-2 py-1.5 text-sky-300">
            ⓘ
          </button>
        )}
      </div>
      {level !== undefined && info && <ItemCard itemKey={chosen.key} level={level} />}
      <div className="flex flex-wrap items-center gap-2">
        <Amount value={amount} onChange={setAmount} placeholder="1" />
        <Act onClick={() => setAmount(String(chosen.quantity))} disabled={busy}>
          » all
        </Act>
        <Act
          onClick={() => {
            onDo(chosen.key, n);
            setAmount("");
          }}
          disabled={busy || n < 1 || n > chosen.quantity}
        >
          » {action}
        </Act>
      </div>
    </div>
  );
}

// ---------- Tavern ----------

export type ChatData = {
  room: string;
  recent: number;
  canSpeak: boolean;
  messages: {
    id: string;
    name: string;
    level: number;
    tag?: string | null;
    text: string;
    at: string;
  }[];
};

function Tavern({ c, busy, act, messages }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">{buildingName("tavern", cityOf(c))}</h2>
      <p className="text-zinc-500">The bar. You have {c.gold} gold.</p>
      <Menu>
        {(Object.keys(DRINKS) as DrinkKey[]).map((k) => (
          <Act
            key={k}
            onClick={() => act("/api/tavern", { drink: k })}
            disabled={busy || c.gold < DRINKS[k].price}
          >
            » {DRINKS[k].name}{" "}
            <span className="text-zinc-500">
              +{DRINKS[k].amount}{" "}
              {DRINKS[k].restores === "hp" ? "health" : DRINKS[k].restores},{" "}
              {DRINKS[k].price} gold
            </span>
          </Act>
        ))}
      </Menu>
      {messages}
      <Divider />
      <ChatRoom room="tavern" busy={busy} act={act} />
    </div>
  );
}

/** A chat room: the tavern chat (spoken in the tavern) or the Bathhouse (from anywhere). */
export function ChatRoom({
  room,
  busy,
  act,
}: {
  room: "tavern" | "bath" | "clan";
  busy: boolean;
  act: Props["act"];
}) {
  const queryClient = useQueryClient();
  const chat = useQuery({
    queryKey: ["chat", room],
    queryFn: () => getJson<ChatData>(`/api/chat?room=${room}`),
    refetchInterval: (q) => (q.state.error ? false : 5_000),
  });
  const [text, setText] = useState("");

  async function say() {
    if (await act("/api/chat", { text, room })) {
      setText("");
      queryClient.invalidateQueries({ queryKey: ["chat", room] });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">
        {room === "bath"
          ? "The Bathhouse"
          : room === "clan"
            ? "Clan chat"
            : "Tavern chat"}
      </h2>
      {chat.data?.canSpeak === false ? (
        <p className="text-sm text-zinc-500">
          You can read from here. To speak, come to The Copper Kettle [1N / 2E].
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <Field
            value={text}
            onChange={setText}
            placeholder="Say something"
            max={CITY.chatLength}
          />
          <Smileys
            onPick={(e) => setText((t) => (t + e).slice(0, CITY.chatLength))}
          />
          <Act onClick={say} disabled={busy || !text.trim()}>
            » Say
          </Act>
        </div>
      )}
      {chat.error && <p className="text-red-400">{chat.error.message}</p>}
      {chat.data?.messages.length === 0 && (
        <p className="text-zinc-500">Quiet here. Say hello!</p>
      )}
      <div className="flex flex-col gap-1">
        {chat.data?.messages.map((m) => (
          <p key={m.id} className="break-words">
            <span className="text-zinc-600">{when(m.at)} </span>
            <ClanTag tag={m.tag} />
            <span className="text-sky-400">{m.name}</span>
            <span className="text-zinc-500">[{m.level}]</span>:{" "}
            <span className="text-zinc-300">{m.text}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

// ---------- Bank ----------

function Bank({ c, busy, act, messages }: Props) {
  const [gold, setGold] = useState("");
  const n = Number(gold);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">{buildingName("bank", cityOf(c))}</h2>
      <p>
        <span className="text-zinc-500">On hand:</span> {c.gold} gold ·{" "}
        <span className="text-zinc-500">In the account:</span> {c.bankGold} gold
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Amount value={gold} onChange={setGold} placeholder="gold" />
        <Act
          onClick={() => act("/api/bank", { action: "deposit", gold: n })}
          disabled={busy || n < 1 || n > c.gold}
        >
          » Deposit
        </Act>
        <Act
          onClick={() => act("/api/bank", { action: "withdraw", gold: n })}
          disabled={busy || n < 1 || n > c.bankGold}
        >
          » Withdraw
        </Act>
      </div>
      {messages}
      <p className="text-xs text-zinc-600">
        Gold from your market sales arrives here.
      </p>
      <Divider />
      <h2 className="font-bold">Vault</h2>
      <StackList
        level={c.level}
        stacks={c.bankItems}
        action="Take"
        busy={busy}
        empty="The vault is empty."
        onDo={(item, quantity) =>
          act("/api/bank", { action: "take", item, quantity })
        }
      />
      <Divider />
      <p className="text-zinc-500">From your bag:</p>
      <StackList
        level={c.level}
        stacks={c.items}
        action="Store"
        busy={busy}
        empty="Your bag is empty."
        onDo={(item, quantity) =>
          act("/api/bank", { action: "store", item, quantity })
        }
      />
      <Divider />
      <GearShelf
        c={c}
        stored={c.bankGear}
        busy={busy}
        place="vault"
        onTake={(gearId) => act("/api/bank", { action: "take_gear", gearId })}
        onPut={(gearId) => act("/api/bank", { action: "store_gear", gearId })}
      />
    </div>
  );
}

type StoredGear = CharacterView["bankGear"][number];
const gearLine = (g: { name: string; title: string | null; grade: number; level: number }) =>
  `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade ? ` +${g.grade}` : ""} · level ${g.level}`;

/** Gear in a vault or a chest: take a piece out, or put one from the bag in. */
export function GearShelf({
  c,
  stored,
  busy,
  place,
  onTake,
  onPut,
}: {
  c: CharacterView;
  stored: StoredGear[];
  busy: boolean;
  place: "vault" | "chest" | "shelter";
  onTake: (id: string) => unknown;
  onPut: (id: string) => unknown;
}) {
  const loose = c.gear.filter((g) => !g.equipped && !g.listed);
  const [takeId, setTakeId] = useState("");
  const [putId, setPutId] = useState("");
  const take = stored.find((g) => g.id === takeId) ?? stored[0];
  const put = loose.find((g) => g.id === putId) ?? loose[0];
  const select = "min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1";
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold">Gear</p>
      {stored.length === 0 ? (
        <p className="text-zinc-500">{place === "vault" ? "No gear in the vault." : "No gear in the chest."}</p>
      ) : (
        <div className="flex gap-2">
          <select value={take?.id ?? ""} onChange={(e) => setTakeId(e.target.value)} className={select}>
            {stored.map((g) => (
              <option key={g.id} value={g.id}>
                {gearLine(g)}
              </option>
            ))}
          </select>
          <Btn onClick={() => take && onTake(take.id)} disabled={busy || !take} className="px-3 py-1">
            Take
          </Btn>
        </div>
      )}
      {take && <GearCard g={take} level={c.level} />}
      {loose.length === 0 ? (
        <p className="text-zinc-500">No loose gear in your bag (worn gear must be taken off first).</p>
      ) : (
        <div className="flex gap-2">
          <select value={put?.id ?? ""} onChange={(e) => setPutId(e.target.value)} className={select}>
            {loose.map((g) => (
              <option key={g.id} value={g.id}>
                {gearLine(g)}
              </option>
            ))}
          </select>
          <Btn onClick={() => put && onPut(put.id)} disabled={busy || !put} className="px-3 py-1">
            {place === "shelter" ? "Leave" : "Put away"}
          </Btn>
        </div>
      )}
      {put && <GearCard g={put} level={c.level} />}
    </div>
  );
}

// ---------- Pawnshop ----------

function Pawnshop({ c, busy, act, messages }: Props) {
  const sellable = c.gear.filter((g) => !g.equipped && !g.listed);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Pawnshop</h2>
      <p className="text-zinc-500">
        &quot;I buy anything. I pay little.&quot; Your Trading:{" "}
        {c.skills.trading} (+{c.skills.trading}% to prices).
      </p>
      {messages}
      <StackList
        level={c.level}
        stacks={c.items}
        action="Sell"
        busy={busy}
        empty="Nothing in your bag to sell."
        extra={(key) => (
          <span className="text-amber-400">
            {" "}
            {pawnPrice(key as ItemKey, c.skills.trading)} g each
          </span>
        )}
        onDo={(item, quantity) => act("/api/pawnshop", { item, quantity })}
      />
      {c.elixirs.length > 0 && (
        <>
          <Divider />
          {c.elixirs.map((e) => (
            <Act
              key={e.id}
              onClick={() => act("/api/elixir", { id: e.id, action: "sell" })}
              disabled={busy}
            >
              » Sell {e.name}{" "}
              <span className="text-zinc-500">×{e.quantity}</span>{" "}
              <span className="text-amber-400">{e.price} g</span>
            </Act>
          ))}
        </>
      )}
      {sellable.length > 0 && (
        <>
          <Divider />
          {sellable.map((g) => (
            <Act
              key={g.id}
              onClick={() => act("/api/pawnshop", { gearId: g.id })}
              disabled={busy}
            >
              » Sell {g.name} <span className="text-zinc-500">+{g.power}</span>{" "}
              <span className="text-amber-400">
                {gearPawnPrice(g.power, c.skills.trading)} g
              </span>
            </Act>
          ))}
        </>
      )}
      <p className="text-xs text-zinc-600">
        Worn gear and gear on the market cannot be sold here.
      </p>
    </div>
  );
}

// ---------- Market ----------

type Lot = {
  id: string;
  seller: string;
  mine: boolean;
  price: number;
  quantity: number;
  item: string | null;
  name: string;
  gear: {
    kind: string;
    power: number;
    level: number;
    durability: number;
    maxDurability: number;
    maker: string;
  } | null;
};

function Market({ c, busy, act, messages }: Props) {
  const queryClient = useQueryClient();
  const lots = useQuery({
    queryKey: ["market"],
    queryFn: () => getJson<{ lots: Lot[] }>("/api/market"),
  });
  const [tab, setTab] = useState<"buy" | "sell" | "auction">("buy");
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["market"] });
  const doAct = async (body: unknown) => {
    if (await act("/api/market", body)) refresh();
  };
  const myLots = lots.data?.lots.filter((l) => l.mine) ?? [];
  const forSale = lots.data?.lots.filter((l) => !l.mine) ?? [];
  const sellableGear = c.gear.filter((g) => !g.equipped && !g.listed);
  const sellFilter = useKindFilter();
  const buyFilter = useKindFilter();

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Market Row</h2>
      <p>
        <Act onClick={() => setTab("buy")} disabled={tab === "buy"}>
          Buy
        </Act>
        {" · "}
        <Act onClick={() => setTab("sell")} disabled={tab === "sell"}>
          Sell ({myLots.length}/{CITY.maxLotsPerSeller})
        </Act>
        {" · "}
        <Act onClick={() => setTab("auction")} disabled={tab === "auction"}>
          Auction
        </Act>
      </p>
      {messages}
      {lots.isLoading && <p className="text-zinc-500">Loading…</p>}
      {lots.error && <p className="text-red-400">{lots.error.message}</p>}

      {tab === "auction" && <Auction c={c} busy={busy} act={act} />}
      {tab === "buy" && (
        <>
          <p className="text-zinc-500">You have {c.gold} gold.</p>
          {lots.data && forSale.length === 0 && (
            <p className="text-zinc-500">Nobody is selling anything yet.</p>
          )}
          <KindChips keys={forSale.map((l) => l.item ?? GEAR_KEY)} value={buyFilter.kind} onChange={buyFilter.setKind} />
          {buyFilter.keep(forSale, (l) => l.item ?? GEAR_KEY).map((l) => {
            const n = l.gear ? 1 : Number(amounts[l.id] || 1);
            return (
              <div key={l.id}>
                <p>
                  {l.name} <span className="text-zinc-500">×{l.quantity}</span>{" "}
                  <span className="text-amber-400">
                    {l.price} g{l.gear ? "" : " each"}
                  </span>
                </p>
                <p className="text-xs text-zinc-500">
                  Seller {l.seller}
                  {l.gear &&
                    ` · +${l.gear.power}, level ${l.gear.level}, forged by ${l.gear.maker}`}
                </p>
                <div className="flex items-center gap-3">
                  {!l.gear && (
                    <Amount
                      value={amounts[l.id] ?? ""}
                      onChange={(v) => setAmounts({ ...amounts, [l.id]: v })}
                      placeholder="1"
                    />
                  )}
                  <Act
                    onClick={() =>
                      doAct({ action: "buy", lotId: l.id, quantity: n })
                    }
                    disabled={
                      busy || n < 1 || n > l.quantity || n * l.price > c.gold
                    }
                  >
                    » Buy for {n * l.price} g
                  </Act>
                </div>
              </div>
            );
          })}
        </>
      )}

      {tab === "sell" && (
        <>
          {myLots.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center gap-x-3">
              <span>
                {l.name} ×{l.quantity}{" "}
                <span className="text-amber-400">{l.price} g</span>
              </span>
              <Act
                onClick={() => doAct({ action: "cancel", lotId: l.id })}
                disabled={busy}
              >
                » Take back
              </Act>
            </div>
          ))}
          <Divider />
          <p className="text-zinc-500">
            Put on sale (price per piece). The gold goes to your bank account.
          </p>
          <KindChips keys={c.items.map((i) => i.key)} value={sellFilter.kind} onChange={sellFilter.setKind} />
          {sellFilter.keep(c.items, (i) => i.key).map((i) => {
            const price = Number(prices[i.key] || 0);
            const n = Number(amounts[i.key] || i.quantity);
            return (
              <div
                key={i.key}
                className="flex flex-wrap items-center gap-x-3 gap-y-1"
              >
                <span className="min-w-40">
                  {i.name} <span className="text-zinc-500">×{i.quantity}</span>
                </span>
                <Amount
                  value={amounts[i.key] ?? ""}
                  onChange={(v) => setAmounts({ ...amounts, [i.key]: v })}
                  placeholder={`${i.quantity}`}
                />
                <Amount
                  value={prices[i.key] ?? ""}
                  onChange={(v) => setPrices({ ...prices, [i.key]: v })}
                  placeholder="price"
                />
                <Act
                  onClick={() =>
                    doAct({ action: "list", item: i.key, quantity: n, price })
                  }
                  disabled={busy || price < 1 || n < 1 || n > i.quantity}
                >
                  » Sell
                </Act>
              </div>
            );
          })}
          {sellableGear.map((g) => {
            const price = Number(prices[g.id] || 0);
            return (
              <div
                key={g.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1"
              >
                <span className="min-w-40">
                  {g.name} <span className="text-zinc-500">+{g.power}</span>
                </span>
                <Amount
                  value={prices[g.id] ?? ""}
                  onChange={(v) => setPrices({ ...prices, [g.id]: v })}
                  placeholder="price"
                />
                <Act
                  onClick={() => doAct({ action: "list", gearId: g.id, price })}
                  disabled={busy || price < 1}
                >
                  » Sell
                </Act>
              </div>
            );
          })}
          {c.items.length === 0 && sellableGear.length === 0 && (
            <p className="text-zinc-500">Nothing to sell.</p>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Engraver ----------

/** Names a piece of gear: once per piece, for CITY.nameGold. */
function Engraver({ c, busy, act, messages }: Props) {
  const free = c.gear.filter((g) => !g.title && !g.listed);
  const named = c.gear.filter((g) => g.title);
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const pick = free.find((g) => g.id === id) ?? free[0];
  const ok = /^[A-Za-z0-9][A-Za-z0-9 '\-]{1,23}$/.test(title.trim());
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Engraver&apos;s Workshop</h2>
      <p className="text-sm text-zinc-400">
        The engraver cuts a name into your gear for {CITY.nameGold.toLocaleString("en")} gold. A piece gets a name only once, and the name stays
        through upgrades. Parcels and gold now go out from Info.
      </p>
      {free.length === 0 ? (
        <p className="text-zinc-500">No gear without a name in your bag.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <select
            value={pick?.id ?? ""}
            onChange={(e) => setId(e.target.value)}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-2"
          >
            {free.map((g) => (
              <option key={g.id} value={g.id}>
                {`${g.name}${g.grade ? ` +${g.grade}` : ""} · level ${g.level}`}
              </option>
            ))}
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={24}
            placeholder="A name: 2–24 English letters"
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-2"
          />
          <Btn
            onClick={async () => {
              if (pick && (await act("/api/gear", { action: "rename", id: pick.id, title: title.trim() }))) setTitle("");
            }}
            disabled={busy || !pick || !ok || c.gold < CITY.nameGold}
            tone="gold"
            className="py-2"
          >
            {`Cut the name (${CITY.nameGold.toLocaleString("en")} gold)`}
          </Btn>
        </div>
      )}
      {messages}
      {named.length > 0 && (
        <p className="text-sm text-zinc-500">
          Named:{" "}
          {named.map((g, i) => (
            <span key={g.id}>
              {i > 0 && ", "}
              <span className="text-amber-200">«{g.title}»</span> {g.name}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** Send gold and things to another hero; goldOnly hides the things (gold transfer). */
export function ParcelForm({
  c,
  busy,
  act,
  messages,
  goldOnly = false,
  fixedTo,
}: Props & { goldOnly?: boolean; fixedTo?: string }) {
  const queryClient = useQueryClient();
  const [typedTo, setTo] = useState("");
  const to = fixedTo ?? typedTo;
  const [text, setText] = useState("");
  const [gold, setGold] = useState("");
  const [items, setItems] = useState<Record<string, number>>({});
  const parcelFilter = useKindFilter();
  const [gear, setGear] = useState<string[]>([]);
  const loose = c.gear.filter((g) => !g.equipped && !g.listed);
  const total = Number(gold || 0) + CITY.parcelFee;

  async function send() {
    if (
      await act("/api/post", {
        to,
        text: text || undefined,
        gold: Number(gold || 0),
        items,
        gear: gear.filter((id) => loose.some((g) => g.id === id)),
      })
    ) {
      setGold("");
      setItems({});
      setGear([]);
      setText("");
      queryClient.invalidateQueries({ queryKey: ["mail"] });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-zinc-500">
        {goldOnly
          ? "Send gold to another hero."
          : "Send gold, things and gear to another hero."}{" "}
        It arrives at once with a letter.
      </p>
      {fixedTo === undefined && (
        <Field
          value={to}
          onChange={setTo}
          placeholder="To: hero's name"
          max={20}
        />
      )}
      <Field
        value={text}
        onChange={setText}
        placeholder="A note (optional)"
        max={300}
      />
      <div className="flex items-center gap-3">
        <span className="text-zinc-500">Gold:</span>
        <Amount value={gold} onChange={setGold} placeholder="0" />
        <span className="text-zinc-500">of {c.gold}</span>
      </div>
      {!goldOnly && <KindChips keys={c.items.map((i) => i.key)} value={parcelFilter.kind} onChange={parcelFilter.setKind} />}
      {!goldOnly &&
        parcelFilter.keep(c.items, (i) => i.key).map((i) => (
          <div key={i.key} className="flex items-center justify-between gap-2">
            <span>
              {i.name}{" "}
              <span className="text-zinc-500">(you have {i.quantity})</span>
            </span>
            <span className="flex items-center gap-3">
              <Act
                onClick={() =>
                  setItems({
                    ...items,
                    [i.key]: Math.max(0, (items[i.key] ?? 0) - 1),
                  })
                }
                label={`fewer ${i.name}`}
              >
                −
              </Act>
              <span className="w-6 text-center">{items[i.key] ?? 0}</span>
              <Act
                onClick={() =>
                  setItems({
                    ...items,
                    [i.key]: Math.min(i.quantity, (items[i.key] ?? 0) + 1),
                  })
                }
                label={`more ${i.name}`}
              >
                +
              </Act>
            </span>
          </div>
        ))}
      {!goldOnly && loose.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-zinc-500">Gear (worn gear must be taken off first):</p>
          {loose.map((g) => (
            <label key={g.id} className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-sky-500"
                checked={gear.includes(g.id)}
                onChange={() => setGear(gear.includes(g.id) ? gear.filter((x) => x !== g.id) : [...gear, g.id])}
              />
              <span>{gearLine(g)}</span>
            </label>
          ))}
        </div>
      )}
      <Act onClick={send} disabled={busy || !to.trim() || total > c.gold}>
        » {goldOnly ? "Send the gold" : "Send the parcel"}{" "}
        <span className="text-zinc-500">(fee {CITY.parcelFee} gold)</span>
      </Act>
      {messages}
    </div>
  );
}

// ---------- Shelter ----------

type ChestData = {
  items: { key: string; name: string; quantity: number }[];
  gear: StoredGear[];
};

function Shelter({ c, busy, act, messages }: Props) {
  const queryClient = useQueryClient();
  const chest = useQuery({
    queryKey: ["chest"],
    queryFn: () => getJson<ChestData>("/api/shelter"),
  });
  const doAct = async (body: unknown) => {
    if (await act("/api/shelter", body))
      queryClient.invalidateQueries({ queryKey: ["chest"] });
  };
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Wanderer&apos;s Rest</h2>
      <Menu>
        <Act
          onClick={() => doAct({ action: "rest" })}
          disabled={busy || c.level > CITY.shelterRestMaxLevel}
        >
          » Nap on the free bench
          <span className="text-zinc-500">
            {" "}
            (newcomers up to level {CITY.shelterRestMaxLevel})
          </span>
        </Act>
      </Menu>
      {messages}
      <Divider />
      <h2 className="font-bold">Shared chest</h2>
      <p className="text-zinc-500">Veterans leave things here for newcomers. Take what you need.</p>
      {chest.data && (
        <StackList
          level={c.level}
          stacks={chest.data.items}
          action="Take"
          busy={busy}
          empty="The chest is empty."
          onDo={(item, quantity) => doAct({ action: "take", item, quantity })}
        />
      )}
      <Divider />
      <p className="text-zinc-500">Leave something from your bag:</p>
      <StackList
        level={c.level}
        stacks={c.items}
        action="Leave"
        busy={busy}
        empty="Your bag is empty."
        onDo={(item, quantity) => doAct({ action: "put", item, quantity })}
      />
      <Divider />
      {chest.data && (
        <GearShelf
          c={c}
          stored={chest.data.gear}
          busy={busy}
          place="shelter"
          onTake={(gearId) => doAct({ action: "take_gear", gearId })}
          onPut={(gearId) => doAct({ action: "put_gear", gearId })}
        />
      )}
    </div>
  );
}

// ---------- Cartographer and teleport ----------

const ALL_CITIES = Object.keys(CITY_DEFS) as CityKey[];

function Cartographer({ c, busy, act, messages }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Cartographer</h2>
      <p className="text-zinc-500">
        A city&apos;s map lets you travel to its gate from anywhere (
        {TELEPORT_STAMINA} stamina). You have {c.gold} gold.
      </p>
      {ALL_CITIES.filter((k) => k !== CAPITAL).map((k) => {
        const city = CITY_DEFS[k];
        const owned = c.travelMaps.includes(k);
        return (
          <p key={k}>
            {city.name}{" "}
            <span className="text-zinc-500">
              [{formatCoords(city.x, city.y)}]
            </span>{" "}
            {owned ? (
              <span className="text-emerald-400">✓ yours</span>
            ) : (
              <Act
                onClick={() => act("/api/cartographer", { city: k })}
                disabled={busy || c.gold < city.mapPrice}
              >
                » Buy for {city.mapPrice.toLocaleString("en")} gold
              </Act>
            )}
          </p>
        );
      })}
      {messages}
    </div>
  );
}

/** Travel by map to any city whose map you own (the capital needs none). */
export function Teleport({ c, busy, act, messages }: Props) {
  const places = ALL_CITIES.filter(
    (k) => k === CAPITAL || c.travelMaps.includes(k),
  );
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Teleport</h2>
      <p className="text-zinc-500">
        Unfold a map and step to that city&apos;s gate. Costs {TELEPORT_STAMINA}{" "}
        stamina; you have {c.stamina}.
      </p>
      <Menu>
        {places.map((k) => (
          <Act
            key={k}
            onClick={() => act("/api/world/teleport", { city: k })}
            disabled={busy || c.stamina < TELEPORT_STAMINA || !!c.insideMine}
          >
            » {CITY_DEFS[k].name}{" "}
            <span className="text-zinc-500">
              [{formatCoords(CITY_DEFS[k].x, CITY_DEFS[k].y)}]
            </span>
          </Act>
        ))}
      </Menu>
      <HomeRoads c={c} busy={busy} act={act} />
      {places.length === 1 && (
        <p className="text-sm text-zinc-500">
          Buy maps of other cities at the Cartographer [2S / 3W] in any city.
        </p>
      )}
      {c.insideMine && (
        <p className="text-sm text-zinc-500">Climb out of the mine first.</p>
      )}
      {messages}
    </div>
  );
}
