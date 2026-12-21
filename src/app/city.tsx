"use client";

import { HeroNameField } from "./hero-name-field";
// Screens of the city buildings: tavern, bank, pawnshop, market, post, shelter.

import { GearCard, ItemCard } from "./loot";
import { KindChips, useKindFilter } from "./kind-filter";
import { ELIXIR_KEY, GEAR_KEY, VIAL_KEY } from "@/content/item-kinds";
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
  isCityKey,
  type CityKey,
} from "@/content/world";
import { getJson } from "./lib/api";
import { TREASURE_MAP, TREASURE_MAPS } from "@/content/treasure";
import { Alchemist } from "./alchemy";
import { Jeweller } from "./jeweller";
import { Auction } from "./auction";
import { GuildHall } from "./guild";
import { HerbShop } from "./herbshop";
import { HomeRoads } from "./house";
import { CastleRoads } from "./castle";
import { Storage } from "./storage";
import { Field, when } from "./talk";
import { Act, AmountPicker, Btn, ClanTag, Divider, Input, Menu, Section, Smileys } from "./ui";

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
      className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-2 text-center text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 7))}
    />
  );
}

type GearPiece = CharacterView["bankGear"][number] | CharacterView["gear"][number];
const gearLine = (g: { name: string; title: string | null; grade: number; level: number }) =>
  `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade ? ` +${g.grade}` : ""} · level ${g.level}`;
type Row = { gear: GearPiece; key: string } | { gear?: undefined; key: string; name: string; quantity: number };
const rowsOf = (stacks: { key: string; name: string; quantity: number }[], gear: GearPiece[] = []): Row[] => [
  ...gear.map((g) => ({ gear: g, key: `${GEAR_KEY}:${g.id}` })),
  ...stacks,
];
const kindKey = (r: Row) => (r.gear ? GEAR_KEY : r.key);

/** A list of stacks and gear pieces, each with one action button (stacks also with an amount box). */
export function StackList({
  stacks,
  gear,
  action,
  busy,
  empty,
  onDo,
  onGear,
  extra,
  level,
}: {
  stacks: { key: string; name: string; quantity: number }[];
  /** Gear pieces shown in the same list; onGear gets the piece's id. */
  gear?: GearPiece[];
  action: string;
  busy: boolean;
  empty: string;
  onDo: (key: string, quantity: number) => void;
  onGear?: (id: string) => void;
  extra?: (key: string) => ReactNode;
  /** The hero's level: with it, tapping a name opens the thing's card. */
  level?: number;
}) {
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const filter = useKindFilter();
  const rows = rowsOf(stacks, gear);
  if (rows.length === 0) return <p className="text-zinc-500">{empty}</p>;
  return (
    <div className="flex flex-col gap-2">
      <KindChips keys={rows.map(kindKey)} value={filter.kind} onChange={filter.setKind} />
      {filter.keep(rows, kindKey).map((r) => {
        const n = Number(amounts[r.key] || 1);
        const name = r.gear ? gearLine(r.gear) : r.name;
        return (
          <div key={r.key} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-40">
              {level === undefined ? (
                name
              ) : (
                <button type="button" onClick={() => setOpen(open === r.key ? null : r.key)} className="text-left underline decoration-zinc-600 decoration-dotted underline-offset-2">
                  {name}
                </button>
              )}
              {!r.gear && (
                <>
                  {" "}
                  <span className="text-zinc-500">×{r.quantity}</span>
                  {extra?.(r.key)}
                </>
              )}
            </span>
            {r.gear ? (
              <Act onClick={() => onGear?.(r.gear.id)} disabled={busy || !onGear}>
                » {action}
              </Act>
            ) : (
              <>
                <Amount value={amounts[r.key] ?? ""} onChange={(v) => setAmounts({ ...amounts, [r.key]: v })} placeholder="1" />
                <Act onClick={() => onDo(r.key, n)} disabled={busy || n < 1 || n > r.quantity}>
                  » {action}
                </Act>
              </>
            )}
            {level !== undefined && open === r.key && (
              <div className="w-full">{r.gear ? <GearCard g={r.gear} level={level} /> : <ItemCard itemKey={r.key} level={level} />}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** One drop-down of stacks and gear with an amount box, an "all" button and one action button — instead of a long list. */
export function StackPicker({
  stacks,
  gear,
  action,
  busy,
  empty,
  onDo,
  onGear,
  level,
}: {
  stacks: { key: string; name: string; quantity: number }[];
  /** Gear pieces in the same drop-down; onGear gets the piece's id. */
  gear?: GearPiece[];
  action: string;
  busy: boolean;
  empty: string;
  onDo: (key: string, quantity: number) => void;
  onGear?: (id: string) => void;
  /** The hero's level: with it, an ⓘ button shows the chosen thing's card. */
  level?: number;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [info, setInfo] = useState(false);
  const [amount, setAmount] = useState("");
  const filter = useKindFilter();
  const all = rowsOf(stacks, gear);
  if (all.length === 0) return <p className="text-zinc-500">{empty}</p>;
  const rows = filter.keep(all, kindKey);
  const chosen = rows.find((r) => r.key === picked) ?? rows[0];
  const n = Number(amount || 1);
  return (
    <div className="flex flex-col gap-1.5">
      <KindChips
        keys={all.map(kindKey)}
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
          {rows.map((r) => (
            <option key={r.key} value={r.key}>
              {r.gear ? gearLine(r.gear) : `${r.name} ×${r.quantity}`}
            </option>
          ))}
        </select>
        {level !== undefined && (
          <button type="button" onClick={() => setInfo((v) => !v)} title="What is it?" className="rounded border border-sky-800 px-2 py-1.5 text-sky-300">
            ⓘ
          </button>
        )}
      </div>
      {level !== undefined && info && (chosen.gear ? <GearCard g={chosen.gear} level={level} /> : <ItemCard itemKey={chosen.key} level={level} />)}
      <div className="flex items-center gap-2">
        {chosen.gear ? (
          <Btn onClick={() => chosen.gear && onGear?.(chosen.gear.id)} disabled={busy || !onGear} tone="go" className="flex-1">
            {action}
          </Btn>
        ) : (
          <>
            <Amount value={amount} onChange={setAmount} placeholder="1" />
            <Btn onClick={() => setAmount(String(chosen.quantity))} disabled={busy} className="px-2.5 py-1.5 text-sm">
              all
            </Btn>
            <Btn
              onClick={() => {
                onDo(chosen.key, n);
                setAmount("");
              }}
              disabled={busy || n < 1 || n > chosen.quantity}
              tone="go"
              className="flex-1"
            >
              {action}
            </Btn>
          </>
        )}
      </div>
    </div>
  );
}

/** Gear in the bag that can be put away: not worn, not on the market. */
export const looseGear = (c: CharacterView) => c.gear.filter((g) => !g.equipped && !g.listed);

/** A quiet note when worn gear is left out of a "put away" list. */
export function WornNote({ c }: { c: CharacterView }) {
  if (!c.gear.some((g) => g.equipped)) return null;
  return <p className="text-xs text-zinc-600">Worn gear is not in the list: take it off first.</p>;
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
    refetchInterval: (q) => (q.state.error ? false : 10_000),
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
  /** Which part made the last move: its answer shows there. */
  const [from, setFrom] = useState<"gold" | "vault">("gold");
  const vault = (body: unknown) => {
    setFrom("vault");
    return act("/api/bank", body);
  };
  const n = Number(gold);
  const g = (x: number) => x.toLocaleString("en");
  const quick = [100, 1_000, 10_000].filter((q) => q <= Math.max(c.gold, c.bankGold));
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">{buildingName("bank", cityOf(c))}</h2>

      {/* Two purses side by side: what you carry and what is safe in the bank. */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-zinc-700 bg-zinc-900/60 p-3">
          <p className="text-xs text-zinc-500"><span aria-hidden>👝</span> <span>On hand:</span></p>
          <p className="text-xl font-bold text-amber-300 tabular-nums">{g(c.gold)}</p>
        </div>
        <div className="rounded-lg border border-amber-600/70 bg-gradient-to-br from-amber-950/60 to-zinc-950 p-3">
          <p className="text-xs text-amber-500"><span aria-hidden>🏦</span> <span>In the account:</span></p>
          <p className="text-xl font-bold text-amber-200 tabular-nums">{g(c.bankGold)}</p>
        </div>
      </div>

      <Section icon="🪙" title="Gold">
        <div className="flex items-center gap-2">
          <Input value={gold} onChange={setGold} placeholder="gold" numeric max={9} />
          <button type="button" onClick={() => setGold("")} disabled={!gold} className="px-2 text-zinc-500 disabled:opacity-30" aria-label="Clear">
            ✕
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setGold(String(n + q))}
              className="rounded-full border border-zinc-600 px-2.5 py-1 text-xs text-zinc-300 hover:border-amber-500 hover:text-amber-200"
            >
              +{g(q)}
            </button>
          ))}
          {c.gold > 0 && (
            <button type="button" onClick={() => setGold(String(c.gold))} className="rounded-full border border-zinc-600 px-2.5 py-1 text-xs text-zinc-300 hover:border-amber-500 hover:text-amber-200">
              all on hand
            </button>
          )}
          {c.bankGold > 0 && (
            <button type="button" onClick={() => setGold(String(c.bankGold))} className="rounded-full border border-zinc-600 px-2.5 py-1 text-xs text-zinc-300 hover:border-amber-500 hover:text-amber-200">
              all in the account
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Btn
            onClick={async () => (setFrom("gold"), await act("/api/bank", { action: "deposit", gold: n })) && setGold("")}
            disabled={busy || n < 1 || n > c.gold}
            tone="gold"
            className="py-3"
          >
            <span aria-hidden>⬇</span> <span>Deposit</span>
          </Btn>
          <Btn
            onClick={async () => (setFrom("gold"), await act("/api/bank", { action: "withdraw", gold: n })) && setGold("")}
            disabled={busy || n < 1 || n > c.bankGold}
            tone="go"
            className="py-3"
          >
            <span aria-hidden>⬆</span> <span>Withdraw</span>
          </Btn>
        </div>
        {from === "gold" && messages}
        <p className="text-xs text-zinc-600">Gold from your market sales arrives here.</p>
      </Section>

      <Section icon="🗄" title="Vault">
        <Storage
          c={c}
          busy={busy}
          kept={{ items: c.bankItems, gear: c.bankGear, elixirs: c.bankElixirs }}
          keptTitle="In the vault"
          keptWhere="in the vault"
          defaultSort="level"
          putLabel="Store"
          emptyKept="The vault is empty."
          messages={from === "vault" && messages}
          take={{
            item: (item, quantity) => vault({ action: "take", item, quantity }),
            gear: (gearId) => vault({ action: "take_gear", gearId }),
            elixir: (id, quantity) => vault({ action: "take_elixir", id, quantity }),
          }}
          put={{
            item: (item, quantity) => vault({ action: "store", item, quantity }),
            gear: (gearId) => vault({ action: "store_gear", gearId }),
            elixir: (id, quantity) => vault({ action: "store_elixir", id, quantity }),
          }}
          bagFooter={<WornNote c={c} />}
        />
      </Section>
    </div>
  );
}

// ---------- Pawnshop ----------

/** Elixirs and poison vials to move between the first-aid kit and a vault or chest: choose one, how many, and act. */
export function ElixirMover({
  title,
  elixirs,
  action,
  busy,
  onDo,
}: {
  title: string;
  elixirs: { id: string; name: string; quantity: number }[];
  action: string;
  busy: boolean;
  onDo: (id: string, quantity: number) => Promise<unknown> | unknown;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  if (elixirs.length === 0) return null;
  const chosen = elixirs.find((e) => e.id === picked) ?? elixirs[0];
  const n = Number(amount || 1);
  const ok = Number.isInteger(n) && n >= 1 && n <= chosen.quantity;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="font-bold text-zinc-300">
        <span aria-hidden>🧪</span> <span>{title}</span>
      </p>
      <select
        value={chosen.id}
        onChange={(e) => {
          setPicked(e.target.value);
          setAmount("");
        }}
        aria-label="Choose a thing"
        className="min-w-0 rounded border border-sky-800 bg-zinc-900 px-2 py-2 text-sky-300"
      >
        {elixirs.map((e) => (
          <option key={e.id} value={e.id}>
            {`${e.name} ×${e.quantity}`}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-2">
        <Amount value={amount} onChange={setAmount} placeholder="1" />
        <Btn onClick={() => setAmount(String(chosen.quantity))} disabled={busy} className="px-2.5 py-1.5 text-sm">
          all
        </Btn>
        <Btn
          onClick={async () => {
            if (await onDo(chosen.id, n)) setAmount("");
          }}
          disabled={busy || !ok}
          tone="go"
          className="flex-1"
        >
          {action}
        </Btn>
      </div>
    </div>
  );
}

/** Elixirs for the pawnbroker: choose one, how many, and sell. */
function ElixirSale({ elixirs, busy, act }: { elixirs: CharacterView["elixirs"]; busy: boolean; act: ActFn }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const chosen = elixirs.find((e) => e.id === picked) ?? elixirs[0];
  const n = Number(amount || 1);
  const ok = n >= 1 && n <= chosen.quantity;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="font-bold text-zinc-300">
        <span aria-hidden>🧪</span> <span>Elixirs</span>
      </p>
      <select
        value={chosen.id}
        onChange={(e) => {
          setPicked(e.target.value);
          setAmount("");
        }}
        aria-label="Choose a thing"
        className="min-w-0 rounded border border-sky-800 bg-zinc-900 px-2 py-2 text-sky-300"
      >
        {elixirs.map((e) => (
          <option key={e.id} value={e.id}>
            {`${e.name} ×${e.quantity}`}
          </option>
        ))}
      </select>
      <p className="text-amber-400">{ok ? `${chosen.price} g each · ${chosen.price * n} g in all` : `${chosen.price} g each`}</p>
      <div className="flex items-center gap-2">
        <Amount value={amount} onChange={setAmount} placeholder="1" />
        <Btn onClick={() => setAmount(String(chosen.quantity))} disabled={busy} className="px-2.5 py-1.5 text-sm">
          all
        </Btn>
        <Btn
          onClick={async () => (await act("/api/elixir", { id: chosen.id, action: "sell", quantity: n })) && setAmount("")}
          disabled={busy || !ok}
          tone="go"
          className="flex-1"
        >
          Sell
        </Btn>
      </div>
    </div>
  );
}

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
          <ElixirSale elixirs={c.elixirs} busy={busy} act={act} />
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
  /** An elixir lot: "elixir" or "vial" (a poison vial). */
  elixir: "elixir" | "vial" | null;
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
  const lotKind = (l: Lot) => (l.elixir === "vial" ? VIAL_KEY : l.elixir ? ELIXIR_KEY : (l.item ?? GEAR_KEY));
  // Things and elixirs (from the first-aid kit) to put on sale.
  const sellRows = [
    ...c.items.map((i) => ({ key: i.key, kind: i.key, name: i.name, quantity: i.quantity, what: { item: i.key } as Record<string, string> })),
    ...c.elixirs.map((e) => ({ key: `e:${e.id}`, kind: e.poison > 0 ? VIAL_KEY : ELIXIR_KEY, name: e.name, quantity: e.quantity, what: { elixirId: e.id } as Record<string, string> })),
  ];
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
          <KindChips keys={forSale.map(lotKind)} value={buyFilter.kind} onChange={buyFilter.setKind} />
          {buyFilter.keep(forSale, lotKind).map((l) => {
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
          <KindChips keys={sellRows.map((i) => i.kind)} value={sellFilter.kind} onChange={sellFilter.setKind} />
          {sellFilter.keep(sellRows, (i) => i.kind).map((i) => {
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
                    doAct({ action: "list", ...i.what, quantity: n, price })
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
          {sellRows.length === 0 && sellableGear.length === 0 && (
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
  const [elixirs, setElixirs] = useState<Record<string, number>>({});
  const loose = c.gear.filter((g) => !g.equipped && !g.listed);
  const g = Number(gold || 0);
  const total = g + CITY.parcelFee;
  const things = Object.entries(items).filter(([key, n]) => n > 0 && c.items.some((i) => i.key === key));
  const thingCount = things.reduce((a, [, n]) => a + n, 0);
  const pieces = gear.filter((id) => loose.some((x) => x.id === id));
  const vials = Object.entries(elixirs).filter(([id, n]) => n > 0 && c.elixirs.some((e) => e.id === id));
  const empty = g === 0 && thingCount === 0 && pieces.length === 0 && vials.length === 0;
  const fmt = (n: number) => n.toLocaleString("en");
  const chip = "rounded-full border border-zinc-600 px-2.5 py-1 text-xs text-zinc-300 hover:border-amber-500 hover:text-amber-200";

  async function send() {
    if (await act("/api/post", { to, text: text || undefined, gold: g, items: Object.fromEntries(things), gear: pieces, elixirs: Object.fromEntries(vials) })) {
      setGold("");
      setItems({});
      setElixirs({});
      setGear([]);
      setText("");
      queryClient.invalidateQueries({ queryKey: ["mail"] });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-zinc-500">
        {goldOnly ? "Send gold to another hero." : "Send gold, things, elixirs and gear to another hero."} Gold goes straight to their bank; things, elixirs
        and gear wait in the letter until they take them.
      </p>

      <Section icon="👤" title="Who gets it">
        {fixedTo === undefined ? (
          <HeroNameField value={to} onChange={setTo} placeholder="To: hero's name" max={20} />
        ) : (
          <p className="font-bold text-sky-300" data-notr>
            {fixedTo}
          </p>
        )}
        <Field value={text} onChange={setText} placeholder="A note (optional)" max={300} />
      </Section>

      <Section icon="🪙" title="Gold" note={`You have ${fmt(c.gold)} gold.`}>
        <div className="flex items-center gap-2">
          <Input value={gold} onChange={setGold} placeholder="0" numeric max={9} />
          <button type="button" onClick={() => setGold("")} disabled={!gold} className="px-2 text-zinc-500 disabled:opacity-30" aria-label="Clear">
            ✕
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[100, 1_000, 10_000]
            .filter((q) => q <= c.gold)
            .map((q) => (
              <button key={q} type="button" onClick={() => setGold(String(Math.min(g + q, Math.max(0, c.gold - CITY.parcelFee))))} className={chip}>
                +{fmt(q)}
              </button>
            ))}
          {c.gold > CITY.parcelFee && (
            <button type="button" onClick={() => setGold(String(c.gold - CITY.parcelFee))} className={chip}>
              all on hand
            </button>
          )}
        </div>
      </Section>

      {!goldOnly && (
        <Section icon="🎒" title="Things">
          <KindChips keys={c.items.map((i) => i.key)} value={parcelFilter.kind} onChange={parcelFilter.setKind} />
          <AmountPicker
            options={parcelFilter.keep(c.items, (i) => i.key).map((i) => ({ key: i.key, label: `${i.name} (you have ${i.quantity})`, max: i.quantity }))}
            chosen={items}
            onChange={(key, n) => setItems({ ...items, [key]: n })}
            empty="Your bag is empty."
          />
        </Section>
      )}

      {!goldOnly && c.elixirs.length > 0 && (
        <Section icon="🧪" title="Elixirs and poisons" note="From your first-aid kit.">
          <AmountPicker
            options={c.elixirs.map((e) => ({ key: e.id, label: `${e.name} (you have ${e.quantity})`, max: e.quantity }))}
            chosen={elixirs}
            onChange={(id, n) => setElixirs({ ...elixirs, [id]: n })}
          />
        </Section>
      )}

      {!goldOnly && loose.length > 0 && (
        <Section icon="⚔" title="Gear" note="Worn gear must be taken off first.">
          <div className="flex flex-col gap-1.5">
            {loose.map((p) => {
              const on = gear.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setGear(on ? gear.filter((x) => x !== p.id) : [...gear, p.id])}
                  className={`flex items-center gap-2 rounded border px-3 py-2 text-left ${on ? "border-emerald-500 bg-emerald-950/50 text-emerald-100" : "border-zinc-700 text-zinc-300 hover:border-zinc-500"}`}
                >
                  <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-zinc-600"}`}>
                    {on ? "✓" : ""}
                  </span>
                  <span>{gearLine(p)}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {/* What goes out, what it costs, and the one button. */}
      <div className="flex flex-col gap-2 rounded-lg border border-amber-600/60 bg-gradient-to-b from-amber-950/50 to-zinc-950 p-3">
        <p className="font-bold text-amber-200">
          <span aria-hidden>📜</span> <span>In the parcel</span>
        </p>
        {empty ? (
          <p className="text-sm text-zinc-500">Nothing yet.</p>
        ) : (
          <ul className="flex flex-col gap-0.5 text-sm text-zinc-200">
            {g > 0 && <li>{`🪙 ${fmt(g)} gold`}</li>}
            {things.map(([key, n]) => (
              <li key={key}>{`🎒 ${c.items.find((i) => i.key === key)?.name ?? key} ×${n}`}</li>
            ))}
            {vials.map(([id, n]) => (
              <li key={id}>{`🧪 ${c.elixirs.find((e) => e.id === id)?.name ?? "?"} ×${n}`}</li>
            ))}
            {pieces.map((id) => {
              const p = loose.find((x) => x.id === id)!;
              return <li key={id}>{`⚔ ${gearLine(p)}`}</li>;
            })}
          </ul>
        )}
        <p className="flex justify-between border-t border-zinc-800 pt-1.5 text-sm text-zinc-400">
          <span>{`Fee: ${CITY.parcelFee} gold`}</span>
          <span className={total > c.gold ? "text-rose-400" : "text-amber-300"}>{`In all: ${fmt(total)} gold`}</span>
        </p>
        {total > c.gold && <p className="text-xs text-rose-400">Not enough gold on hand.</p>}
        <Btn onClick={send} disabled={busy || !to.trim() || total > c.gold || empty} tone="gold" className="w-full py-3 text-lg">
          <span aria-hidden>{goldOnly ? "🪙" : "📦"}</span> <span>{goldOnly ? "Send the gold" : "Send the parcel"}</span>
        </Btn>
      </div>
      {messages}
    </div>
  );
}

// ---------- Shelter ----------

type ChestData = {
  items: { key: string; name: string; quantity: number }[];
  gear: CharacterView["bankGear"][number][];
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
        <StackPicker
          level={c.level}
          stacks={chest.data.items}
          gear={[...chest.data.gear].sort((a, b) => a.level - b.level)}
          action="Take"
          busy={busy}
          empty="The chest is empty."
          onDo={(item, quantity) => doAct({ action: "take", item, quantity })}
          onGear={(gearId) => doAct({ action: "take_gear", gearId })}
        />
      )}
      <Divider />
      <p className="text-zinc-500">Leave something from your bag:</p>
      <StackPicker
        level={c.level}
        stacks={c.items}
        gear={looseGear(c)}
        action="Leave"
        busy={busy}
        empty="Your bag is empty."
        onDo={(item, quantity) => doAct({ action: "put", item, quantity })}
        onGear={(gearId) => doAct({ action: "put_gear", gearId })}
      />
      <WornNote c={c} />
    </div>
  );
}

// ---------- Cartographer and teleport ----------

const ALL_CITIES = Object.keys(CITY_DEFS) as CityKey[];

/** Treasure maps the hero holds: where each cross is and until when. */
export function TreasureMapList({ c }: { c: CharacterView }) {
  if (c.treasureMaps.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      {c.treasureMaps.map((m) => {
        const here = !c.inCity && !c.insideMine && c.x === m.x && c.y === m.y;
        const until = new Date(m.expiresAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
        const from = isCityKey(m.city) ? CITY_DEFS[m.city].name : m.city;
        return (
          <p key={m.id} className={here ? "text-amber-300" : "text-zinc-400"}>
            {`🗺 Treasure map of ${from}: the cross is at [${formatCoords(m.x, m.y)}], until ${until}.`}
            {here && <span className="font-bold">{" You stand on the cross — dig!"}</span>}
          </p>
        );
      })}
    </div>
  );
}

function Cartographer({ c, busy, act, messages }: Props) {
  const here = cityOf(c);
  const treasure = TREASURE_MAPS[here];
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Cartographer</h2>
      <h3 className="font-bold">Treasure map</h3>
      <p className="text-zinc-500">
        {`One treasure map a day, for whoever buys it first. The cross is ${TREASURE_MAP.minSteps}–${TREASURE_MAP.maxSteps} steps from ${CITY_DEFS[here].name}, and only the buyer can dig the chest up there, within ${TREASURE_MAP.days} days. Inside: gold and a piece of jewellery; the farther the city, the richer the chest.`}
      </p>
      {c.treasureMapForSale ? (
        <p>
          <Act onClick={() => act("/api/treasure-map")} disabled={busy || c.gold < treasure.price}>
            {`» Buy the treasure map for ${treasure.price.toLocaleString("en")} gold`}
          </Act>
        </p>
      ) : (
        <p className="text-zinc-500">{"Today's treasure map is sold. A new one comes within a day."}</p>
      )}
      <TreasureMapList c={c} />
      <h3 className="font-bold">City maps</h3>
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
      <CastleRoads c={c} busy={busy} act={act} />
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
