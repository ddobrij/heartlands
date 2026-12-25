"use client";

// Market Row: a striped awning over three tabs (its look is in workshop.tsx). Buy: every thing is a line
// with its price, tap it to see what it is and pay. Your stall: what you sell and what you may add.
// The auction is in auction.tsx.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { fitsInBag } from "@/content/bag";
import { CITY } from "@/content/city";
import { Auction } from "./auction";
import type { Props } from "./city";
import { KindChips, useKindFilter } from "./kind-filter";
import { getJson } from "./lib/api";
import { dealFrom } from "@/server/game/city";
import { useNameMatch } from "./translator";
import { Icon } from "./ui";
import { OwnInHand, OwnTray, cardOf, factsOf, iconOf, kindOf, nameOf, ownGoods, type Goods } from "./wares";
import { Bench, Coins, Do, Empty, GoldBox, Heading, Part, Small, Stepper, Tabs, Ware, Workshop, useAnswer } from "./workshop";

type Lot = Goods & { id: string; seller: string; mine: boolean; price: number; quantity: number; grows: boolean };

type Tab = "buy" | "sell" | "auction";
const TABS: [Tab, string, string][] = [
  ["buy", "shop", "Buy"],
  ["sell", "swap-bag", "Your stall"],
  ["auction", "scales", "Auction"],
];

type Room = Pick<Props, "c" | "busy"> & {
  lots: Lot[];
  send: (body: unknown) => Promise<boolean>;
  here: (at: string) => ReactNode;
  setAt: (at: string | null) => void;
};

export function Market({ c, busy, act, messages }: Props) {
  const queryClient = useQueryClient();
  const lots = useQuery({ queryKey: ["market"], queryFn: () => getJson<{ lots: Lot[] }>("/api/market") });
  const [tab, setTab] = useState<Tab>("buy");
  const { setAt, here } = useAnswer(busy, messages);
  const all = lots.data?.lots ?? [];
  const mine = all.filter((l) => l.mine);
  const room: Room = {
    c,
    busy,
    lots: all,
    here,
    setAt,
    // Also after a refusal: someone may have bought the thing a moment ago.
    send: async (body) => {
      const ok = await act("/api/market", body);
      void queryClient.invalidateQueries({ queryKey: ["market"] });
      return ok;
    },
  };
  return (
    <Workshop
      master="market"
      name="Market Row"
      words="Striped awnings, lanterns, a dozen voices at once. Heroes sell to heroes here."
      skills={[
        ["Your gold", <Coins key="gold" gold={c.gold} />],
        ["On your stall", mine.length],
        ["Trading", c.skills.trading],
      ]}
    >
      <Tabs
        tabs={TABS}
        tab={tab}
        onTab={(next) => {
          setTab(next);
          setAt(null);
        }}
      />
      {tab === "auction" ? (
        <Auction c={c} busy={busy} act={act} here={here} setAt={setAt} />
      ) : lots.isPending ? (
        <Empty>Loading…</Empty>
      ) : lots.isError ? (
        <p className="text-sm text-red-400">{lots.error.message}</p>
      ) : tab === "buy" ? (
        <Stalls {...room} />
      ) : (
        <YourStall {...room} />
      )}
    </Workshop>
  );
}

type Sort = "new" | "cheap" | "dear";

/** Search and order appear once there is something to look through. */
const MANY = 6;

/** A long list opens in steps, so that a phone never draws hundreds of lots at once. */
const STEP = 30;
const STALL_STEP = 10;

function More({ left, onClick }: { left: number; onClick: () => void }) {
  if (left <= 0) return null;
  return (
    <div className="flex justify-center">
      <Small onClick={onClick}>{`Show more (${left})`}</Small>
    </div>
  );
}

function Stalls({ c, busy, lots, send, here, setAt }: Room) {
  const goods = lots.filter((l) => !l.mine);
  const filter = useKindFilter();
  const matches = useNameMatch();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [open, setOpen] = useState<string | null>(null);
  const [n, setN] = useState(1);
  const [about, setAbout] = useState(false);
  /** The lot of the last purchase: its answer moves to the top once the lot is sold out. */
  const [last, setLast] = useState<string | null>(null);
  const [limit, setLimit] = useState(STEP);

  const shown = filter.keep(goods, kindOf).filter((l) => matches(nameOf(l), search));
  if (sort !== "new") shown.sort((a, b) => (sort === "cheap" ? a.price - b.price : b.price - a.price));
  const box = "h-10 rounded-lg border border-indigo-800 bg-zinc-950 text-sm text-zinc-200 focus:border-amber-400 focus:outline-none";

  return (
    <section className="flex min-w-0 flex-col gap-3">
      {last && !shown.some((l) => l.id === last && l.id === open) && here(last)}
      {goods.length >= MANY && (
        <div className="flex gap-2">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search by name" className={`min-w-0 flex-1 px-3 placeholder:text-zinc-500 ${box}`} />
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className={`px-2 ${box}`}>
            <option value="new">Newest first</option>
            <option value="cheap">Cheapest first</option>
            <option value="dear">Dearest first</option>
          </select>
        </div>
      )}
      {goods.length > 0 && <KindChips pills keys={goods.map(kindOf)} value={filter.kind} onChange={filter.setKind} />}
      {goods.length === 0 && <Empty>Nobody is selling anything yet.</Empty>}
      {goods.length > 0 && shown.length === 0 && <Empty>Nothing with that name.</Empty>}
      <div className="flex flex-col gap-2">
        {shown.slice(0, limit).map((l) => {
          const isOpen = open === l.id;
          const icon = iconOf(l);
          // No more than the purse pays for and the bag has room for.
          const fits = l.item ? fitsInBag(c.bag, l.item, l.quantity) : l.quantity;
          const max = l.gear ? 1 : Math.max(1, Math.min(fits, Math.floor(c.gold / l.price)));
          const count = Math.min(n, max);
          const cost = l.price * count;
          const short = l.price - c.gold;
          return (
            <Ware
              key={l.id}
              icon={icon.name}
              tint={icon.tint}
              name={nameOf(l)}
              count={l.gear ? undefined : l.quantity}
              notes={
                <>
                  <span>{factsOf(l, c)}</span>
                  <span>
                    <span>Seller</span> <span data-notr>{l.seller}</span>
                  </span>
                  {l.grows && <span className="text-emerald-300/80">Trading may grow</span>}
                </>
              }
              side={
                <>
                  <span className={short > 0 ? "opacity-50" : ""}>
                    <Coins gold={l.price} />
                  </span>
                  {l.quantity > 1 && <span className="text-[11px] text-zinc-400">per piece</span>}
                </>
              }
              open={isOpen}
              onTap={() => {
                setOpen(isOpen ? null : l.id);
                setN(1);
                setAbout(false);
                setAt(null);
              }}
            >
              {isOpen && (
                <>
                  {about && cardOf(l, c, () => setAbout(false))}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {l.quantity > 1 ? <Stepper value={count} min={1} max={max} onChange={setN} /> : <span />}
                    {!l.elixir && !about && <Small onClick={() => setAbout(true)}>What is it?</Small>}
                  </div>
                  {short > 0 ? (
                    <p className="text-sm text-rose-300">{`You are ${short.toLocaleString("en")} gold short.`}</p>
                  ) : (
                    <Do
                      disabled={busy}
                      onClick={async () => {
                        setAt(l.id);
                        setLast(l.id);
                        if (await send({ action: "buy", lotId: l.id, quantity: count })) setN(1);
                      }}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <span>Buy</span>
                        {count > 1 && <span className="tabular-nums">×{count}</span>}
                        <Coins gold={cost} />
                      </span>
                    </Do>
                  )}
                  {here(l.id)}
                </>
              )}
            </Ware>
          );
        })}
      </div>
      <More left={shown.length - limit} onClick={() => setLimit(limit + STEP)} />
    </section>
  );
}

function YourStall({ c, busy, lots, send, here, setAt }: Room) {
  const mine = lots.filter((l) => l.mine);
  const goods = ownGoods(c, true);
  const [picked, setPicked] = useState<string | null>(null);
  const [n, setN] = useState(1);
  const [price, setPrice] = useState("");
  const [about, setAbout] = useState(false);
  const own = goods.find((g) => g.id === picked) ?? null;
  const count = own ? Math.min(n, own.quantity) : 0;
  const [limit, setLimit] = useState(STALL_STEP);
  const each = Number(price);
  // Gear is never the same twice, so only stacks are compared with the neighbours.
  const rivals = own && !own.gear ? lots.filter((l) => !l.mine && !l.gear && l.name === own.name).map((l) => l.price) : [];
  const hints: [string, number][] = own ? [...(rivals.length ? [["Neighbours ask", Math.min(...rivals)] as [string, number]] : []), ["Pawnshop gives", own.pawn], ["Trading may grow from", dealFrom(own.pawn)]] : [];

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading title="On your stall" note="When something sells, the gold goes to your bank account and a letter comes to you." />
      {mine.length === 0 ? (
        <Empty>Your stall is empty. Choose a thing below.</Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {mine.slice(0, limit).map((l) => {
            const icon = iconOf(l);
            return (
              <div key={l.id} className="flex items-center gap-3 rounded-xl border border-indigo-900/60 bg-zinc-950/40 px-3 py-2">
                <Icon name={icon.name} className={icon.tint} size="1.8rem" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
                  <span className="leading-tight font-bold text-zinc-100">
                    <span>{nameOf(l)}</span>
                    {!l.gear && <span className="font-normal text-zinc-400 tabular-nums">{` ×${l.quantity}`}</span>}
                  </span>
                  <span>
                    <Coins gold={l.price} />
                    {l.quantity > 1 && <span className="ml-1.5 text-xs text-zinc-400">per piece</span>}
                  </span>
                </span>
                <Small
                  disabled={busy}
                  onClick={() => {
                    setAt("stall");
                    void send({ action: "cancel", lotId: l.id });
                  }}
                >
                  Take back
                </Small>
              </div>
            );
          })}
          <More left={mine.length - limit} onClick={() => setLimit(limit + STALL_STEP)} />
        </div>
      )}
      {here("stall")}

      <Heading title="Put on sale" note="Tap a thing, name your price, and it goes on the stall." />
      <OwnTray
        goods={goods}
        picked={own?.id ?? null}
        taken={count}
        onPick={(id) => {
          const next = id === own?.id ? null : goods.find((g) => g.id === id);
          setPicked(next?.id ?? null);
          setN(next?.quantity ?? 1);
          setPrice("");
          setAbout(false);
          setAt(null);
        }}
      />
      {own && (
        <Bench awake>
          <OwnInHand own={own} c={c} about={about} setAbout={setAbout} />
          <Part>
            {own.quantity > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-zinc-400">How many?</span>
                <Stepper value={count} min={1} max={own.quantity} onChange={setN} />
              </div>
            )}
            <GoldBox label={own.quantity > 1 ? "Price per piece" : "Price"} value={price} max={CITY.maxPrice} placeholder="0" onChange={setPrice} />
            <div className="flex flex-wrap justify-end gap-2">
              {hints.map(([label, gold]) => (
                <button key={label} type="button" onClick={() => setPrice(String(gold))} className="flex min-h-8 items-center gap-1.5 rounded-full border border-indigo-800 px-3 text-xs text-zinc-300 hover:border-amber-400">
                  <span>{label}</span>
                  <Coins gold={gold} />
                </button>
              ))}
            </div>
            <Do
              disabled={busy || each < 1}
              onClick={async () => {
                setAt("sale");
                if (await send({ action: "list", ...own.what, quantity: count, price: each })) {
                  setPicked(null);
                  setPrice("");
                }
              }}
            >
              {each < 1 ? "Name your price" : "Put on sale"}
            </Do>
            {each > 0 && count > 1 && (
              <p className="flex items-center justify-center gap-2 text-sm text-zinc-400">
                <span>If all is sold, you get</span>
                <Coins gold={each * count} />
              </p>
            )}
          </Part>
        </Bench>
      )}
      {here("sale")}
    </section>
  );
}
