"use client";

// The auction house, inside Market Row: bid, buy out, open your own auctions.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { CITY } from "@/content/city";
import type { Props } from "./city";
import { KindChips, useKindFilter } from "./kind-filter";
import { getJson } from "./lib/api";
import { dealFrom } from "@/server/game/city";
import { Tab } from "./ui";
import { OwnInHand, OwnTray, cardOf, factsOf, iconOf, kindOf, nameOf, ownGoods, type Goods } from "./wares";
import { Bench, Coins, Do, Empty, GoldBox, Heading, Part, Small, Stepper, Ware } from "./workshop";

type AuctionLot = Goods & {
  id: string;
  seller: string;
  mine: boolean;
  leading: boolean;
  quantity: number;
  startPrice: number;
  buyout: number | null;
  bid: number | null;
  minBid: number;
  endsAt: string;
};

type Room = Pick<Props, "c" | "busy"> & {
  send: (body: unknown) => Promise<boolean>;
  here: (at: string) => ReactNode;
  setAt: (at: string | null) => void;
};

function timeLeft(iso: string) {
  const s = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : m > 0 ? `${m} min` : "less than a minute";
}

/** The price at the end of a line, and what it means. */
function Standing({ l }: { l: AuctionLot }) {
  return (
    <>
      <Coins gold={l.bid ?? l.startPrice} />
      <span className={`text-[11px] ${l.leading ? "font-bold text-emerald-400" : "text-zinc-400"}`}>{l.leading ? "you lead" : l.bid === null ? "no bids yet" : "highest bid"}</span>
    </>
  );
}

function Notes({ l, c }: { l: AuctionLot; c: Props["c"] }) {
  return (
    <>
      <span>{factsOf(l, c)}</span>
      {!l.mine && (
        <span>
          <span>Seller</span> <span data-notr>{l.seller}</span>
        </span>
      )}
      <span className="text-indigo-300">{`ends in ${timeLeft(l.endsAt)}`}</span>
    </>
  );
}

export function Auction({ c, busy, act, here, setAt }: Pick<Props, "c" | "busy" | "act"> & Pick<Room, "here" | "setAt">) {
  const queryClient = useQueryClient();
  const lots = useQuery({ queryKey: ["auction"], queryFn: () => getJson<{ lots: AuctionLot[] }>("/api/auction"), refetchInterval: 30_000 });
  const [side, setSide] = useState<"all" | "mine">("all");
  if (lots.isPending) return <Empty>Loading…</Empty>;
  if (lots.isError) return <p className="text-sm text-red-400">{lots.error.message}</p>;
  const mine = lots.data.lots.filter((l) => l.mine);
  const others = lots.data.lots.filter((l) => !l.mine);
  const room: Room = {
    c,
    busy,
    here,
    setAt,
    send: async (body) => {
      const ok = await act("/api/auction", body);
      void queryClient.invalidateQueries({ queryKey: ["auction"] });
      return ok;
    },
  };
  const go = (next: "all" | "mine") => () => {
    setSide(next);
    setAt(null);
  };
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex gap-5 text-sm">
        <Tab on={side === "all"} onClick={go("all")}>
          <span>Bidding</span> <span className="text-zinc-500">{others.length}</span>
        </Tab>
        <Tab on={side === "mine"} onClick={go("mine")}>
          <span>Your auctions</span>{" "}
          <span className="text-zinc-500">
            {mine.length}/{CITY.auctionLotsPerSeller}
          </span>
        </Tab>
      </div>
      {side === "all" ? <Bidding {...room} lots={others} /> : <YourAuctions {...room} lots={mine} />}
    </section>
  );
}

function Bidding({ c, busy, lots, send, here, setAt }: Room & { lots: AuctionLot[] }) {
  const filter = useKindFilter();
  const [open, setOpen] = useState<string | null>(null);
  const [bid, setBid] = useState("");
  const [about, setAbout] = useState(false);
  /** The auction acted on last: its answer moves to the top once the auction is over. */
  const [last, setLast] = useState<string | null>(null);
  const shown = filter.keep(lots, kindOf);
  return (
    <>
      <p className="text-xs text-zinc-400">
        Bid on goods: when time runs out, the highest bid wins. Your gold is held while you lead; if someone outbids you, it goes back to
        your bank account. A buyout ends the auction at once.
      </p>
      {last && !shown.some((l) => l.id === last && l.id === open) && here(last)}
      {lots.length > 0 && <KindChips pills keys={lots.map(kindOf)} value={filter.kind} onChange={filter.setKind} />}
      {lots.length === 0 && <Empty>No auctions right now.</Empty>}
      <div className="flex flex-col gap-2">
        {shown.map((l) => {
          const isOpen = open === l.id;
          const icon = iconOf(l);
          const cap = l.buyout ?? CITY.maxPrice;
          const least = Math.min(l.minBid, cap);
          const amount = Number(bid || least);
          // The leader's gold is already held: only the difference is paid.
          const held = l.leading ? (l.bid ?? 0) : 0;
          const doIt = (body: unknown) => async () => {
            setAt(l.id);
            setLast(l.id);
            if (await send(body)) setBid("");
          };
          return (
            <Ware
              key={l.id}
              icon={icon.name}
              tint={icon.tint}
              name={nameOf(l)}
              count={l.gear ? undefined : l.quantity}
              notes={<Notes l={l} c={c} />}
              side={<Standing l={l} />}
              open={isOpen}
              onTap={() => {
                setOpen(isOpen ? null : l.id);
                setBid("");
                setAbout(false);
                setAt(null);
              }}
            >
              {isOpen && (
                <>
                  {about ? (
                    cardOf(l, c, () => setAbout(false))
                  ) : (
                    <div className="flex justify-end">
                      <Small onClick={() => setAbout(true)}>What is it?</Small>
                    </div>
                  )}
                  <GoldBox label="Your bid" value={bid} max={cap} placeholder={least.toLocaleString("en")} onChange={setBid} />
                  {amount < least ? (
                    <p className="text-sm text-rose-300">{`Bid at least ${least.toLocaleString("en")} gold.`}</p>
                  ) : (
                    amount - held > c.gold && <p className="text-sm text-rose-300">{`You are ${(amount - held - c.gold).toLocaleString("en")} gold short.`}</p>
                  )}
                  <Do disabled={busy || amount < least || amount - held > c.gold} onClick={doIt({ action: "bid", lotId: l.id, amount })}>
                    <span className="inline-flex items-center gap-2.5">
                      <span>Place a bid</span>
                      <Coins gold={amount} />
                    </span>
                  </Do>
                  {l.buyout !== null && (
                    <Small disabled={busy || l.buyout - held > c.gold} onClick={doIt({ action: "buyout", lotId: l.id })}>
                      <span className="inline-flex items-center gap-2.5">
                        <span>Buy out at once</span>
                        <Coins gold={l.buyout} />
                      </span>
                    </Small>
                  )}
                  {here(l.id)}
                </>
              )}
            </Ware>
          );
        })}
      </div>
    </>
  );
}

function YourAuctions({ c, busy, lots, send, here, setAt }: Room & { lots: AuctionLot[] }) {
  const goods = ownGoods(c, false);
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [n, setN] = useState(1);
  const [start, setStart] = useState("");
  const [buyout, setBuyout] = useState("");
  const [hours, setHours] = useState<number>(CITY.auctionHours[1]);
  const [about, setAbout] = useState(false);
  const own = goods.find((g) => g.id === picked) ?? null;
  const count = own ? Math.min(n, own.quantity) : 0;
  const full = lots.length >= CITY.auctionLotsPerSeller;
  const from = Number(start);
  const fee = Math.max(1, Math.floor((from * CITY.auctionFeePercent) / 100));
  const lowBuyout = buyout !== "" && Number(buyout) <= from;
  return (
    <>
      {lots.length === 0 && <Empty>You have no auctions running.</Empty>}
      <div className="flex flex-col gap-2">
        {lots.map((l) => {
          const icon = iconOf(l);
          return (
            <Ware
              key={l.id}
              icon={icon.name}
              tint={icon.tint}
              name={nameOf(l)}
              count={l.gear ? undefined : l.quantity}
              notes={<Notes l={l} c={c} />}
              side={<Standing l={l} />}
              open={open === l.id}
              onTap={() => setOpen(open === l.id ? null : l.id)}
            >
              {l.buyout !== null && (
                <p className="flex items-center justify-between gap-2 text-sm text-zinc-400">
                  <span>Buyout</span>
                  <Coins gold={l.buyout} />
                </p>
              )}
              {l.bid === null ? (
                <Small
                  disabled={busy}
                  onClick={() => {
                    setAt("mine");
                    void send({ action: "cancel", lotId: l.id });
                  }}
                >
                  Close the auction
                </Small>
              ) : (
                <p className="text-sm text-zinc-400">Someone has bid already. It runs to the end.</p>
              )}
            </Ware>
          );
        })}
      </div>
      {here("mine")}

      <Heading title="Open an auction" note={`Fee: ${CITY.auctionFeePercent}% of the start price, at least 1 gold, never returned.`} />
      {full ? (
        <Empty>No room for another auction: wait until one ends.</Empty>
      ) : (
        <OwnTray
          goods={goods}
          picked={own?.id ?? null}
          taken={count}
          onPick={(id) => {
            const next = id === own?.id ? null : goods.find((g) => g.id === id);
            setPicked(next?.id ?? null);
            setN(next?.quantity ?? 1);
            setStart("");
            setBuyout("");
            setAbout(false);
            setAt(null);
          }}
        />
      )}
      {!full && own && (
        <Bench awake>
          <OwnInHand own={own} c={c} about={about} setAbout={setAbout} />
          <Part>
            {own.quantity > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-zinc-400">How many?</span>
                <Stepper value={count} min={1} max={own.quantity} onChange={setN} />
              </div>
            )}
            <GoldBox label={count > 1 ? "Start price for all" : "Start price"} value={start} max={CITY.maxPrice} placeholder="0" onChange={setStart} />
            <div className="flex justify-end">
              <button type="button" onClick={() => setStart(String(dealFrom(own.pawn * count)))} className="flex min-h-8 items-center gap-1.5 rounded-full border border-indigo-800 px-3 text-xs text-zinc-300 hover:border-amber-400">
                <span>Trading may grow from</span>
                <Coins gold={dealFrom(own.pawn * count)} />
              </button>
            </div>
            <GoldBox label="Buyout" value={buyout} max={CITY.maxPrice} placeholder="optional" onChange={setBuyout} />
            {lowBuyout && <p className="text-sm text-rose-300">The buyout price must be higher than the start price.</p>}
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-zinc-400">Runs for</span>
              <span className="flex gap-1.5" role="group">
                {CITY.auctionHours.map((h) => (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={hours === h}
                    onClick={() => setHours(h)}
                    className={`h-10 rounded-lg border px-3 text-sm ${hours === h ? "border-amber-400 bg-indigo-900/60 font-bold text-amber-200" : "border-indigo-900 text-zinc-300 hover:border-indigo-500"}`}
                  >
                    {h === 1 ? "1 hour" : `${h} hours`}
                  </button>
                ))}
              </span>
            </div>
            {from > 0 && fee > c.gold && <p className="text-sm text-rose-300">{`You are ${(fee - c.gold).toLocaleString("en")} gold short.`}</p>}
            <Do
              disabled={busy || from < 1 || lowBuyout || fee > c.gold}
              onClick={async () => {
                setAt("open");
                if (await send({ action: "open", ...own.what, quantity: count, start: from, buyout: buyout ? Number(buyout) : undefined, hours })) setPicked(null);
              }}
            >
              {from < 1 ? (
                "Name your price"
              ) : (
                <span className="inline-flex items-center gap-2.5">
                  <span>Open for a fee of</span>
                  <Coins gold={fee} />
                </span>
              )}
            </Do>
          </Part>
        </Bench>
      )}
      {here("open")}
    </>
  );
}
