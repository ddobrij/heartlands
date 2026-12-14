"use client";

// The auction house, inside Market Row: bid, buy out, open your own auctions.

import { KindChips, useKindFilter } from "./kind-filter";
import { GEAR_KEY, itemKind } from "@/content/item-kinds";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CITY } from "@/content/city";
import { getJson } from "./lib/api";
import type { Props } from "./city";
import { Act, Divider } from "./ui";

type AuctionLot = {
  id: string;
  seller: string;
  mine: boolean;
  leading: boolean;
  name: string;
  quantity: number;
  startPrice: number;
  buyout: number | null;
  bid: number | null;
  minBid: number;
  endsAt: string;
  gear: { kind: string; power: number; level: number; durability: number; maxDurability: number } | null;
};

function timeLeft(iso: string) {
  const s = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : m > 0 ? `${m} min` : "less than a minute";
}

function Num({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      inputMode="numeric"
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
      placeholder={placeholder}
      className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5"
    />
  );
}

export function Auction({ c, busy, act }: Omit<Props, "messages">) {
  const queryClient = useQueryClient();
  const lots = useQuery({ queryKey: ["auction"], queryFn: () => getJson<{ lots: AuctionLot[] }>("/api/auction"), refetchInterval: 30_000 });
  const [bids, setBids] = useState<Record<string, string>>({});
  const [pick, setPick] = useState("");
  const [qty, setQty] = useState("");
  const [start, setStart] = useState("");
  const [buyout, setBuyout] = useState("");
  const [hours, setHours] = useState<number>(CITY.auctionHours[1]);
  const doAct = async (body: unknown) => {
    const ok = await act("/api/auction", body);
    queryClient.invalidateQueries({ queryKey: ["auction"] });
    return ok;
  };
  const all = lots.data?.lots ?? [];
  const mine = all.filter((l) => l.mine);
  const others = all.filter((l) => !l.mine);
  const gear = c.gear.filter((g) => !g.equipped && !g.listed);
  const filter = useKindFilter();
  const pickKeys = [...c.items.map((i) => i.key), ...gear.map(() => GEAR_KEY)];
  const shownItems = filter.kind === "gear" ? [] : filter.keep(c.items, (i) => i.key);
  const shownGear = filter.kind === "all" || filter.kind === "gear" || !pickKeys.some((k) => k !== GEAR_KEY && filter.kind === itemKind(k)) ? gear : [];
  const item = c.items.find((i) => `i:${i.key}` === pick);
  const piece = gear.find((g) => `g:${g.id}` === pick);
  const fee = Math.max(1, Math.floor((Number(start || 0) * CITY.auctionFeePercent) / 100));

  async function open() {
    const body = {
      action: "open",
      start: Number(start),
      buyout: buyout ? Number(buyout) : undefined,
      hours,
      ...(piece ? { gearId: piece.id } : { item: item?.key, quantity: Number(qty || item?.quantity || 1) }),
    };
    if (await doAct(body)) {
      setPick("");
      setQty("");
      setStart("");
      setBuyout("");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-zinc-500">
        Bid on goods: when time runs out, the highest bid wins. Your gold is held while you lead; if someone outbids you, it goes back to
        your bank account. A buyout ends the auction at once.
      </p>
      {lots.isLoading && <p className="text-zinc-500">Loading…</p>}
      {lots.data && others.length === 0 && <p className="text-zinc-500">No auctions right now.</p>}
      {others.map((l) => {
        const amount = Number(bids[l.id] || l.minBid);
        return (
          <div key={l.id}>
            <p>
              {l.name} {!l.gear && <span className="text-zinc-500">×{l.quantity}</span>}{" "}
              <span className="text-amber-400">{l.bid === null ? `start ${l.startPrice} g` : `bid ${l.bid} g`}</span>
              {l.leading && <span className="text-emerald-400"> · you lead</span>}
            </p>
            <p className="text-xs text-zinc-500">
              Seller {l.seller} · ends in {timeLeft(l.endsAt)}
              {l.buyout !== null && ` · buyout ${l.buyout} g`}
              {l.gear && ` · +${l.gear.power}, level ${l.gear.level}`}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Num value={bids[l.id] ?? ""} onChange={(v) => setBids({ ...bids, [l.id]: v })} placeholder={`${l.minBid}`} />
              <Act onClick={() => doAct({ action: "bid", lotId: l.id, amount })} disabled={busy || amount < l.minBid}>
                » Bid {amount} g
              </Act>
              {l.buyout !== null && (
                <Act onClick={() => doAct({ action: "buyout", lotId: l.id })} disabled={busy}>
                  » Buy now {l.buyout} g
                </Act>
              )}
            </div>
          </div>
        );
      })}

      <Divider />
      <p className="font-bold">
        Your auctions ({mine.length}/{CITY.auctionLotsPerSeller})
      </p>
      {mine.map((l) => (
        <div key={l.id} className="flex flex-wrap items-center gap-x-3">
          <span>
            {l.name} {!l.gear && `×${l.quantity}`}{" "}
            <span className="text-amber-400">{l.bid === null ? "no bids yet" : `bid ${l.bid} g`}</span>{" "}
            <span className="text-xs text-zinc-500">ends in {timeLeft(l.endsAt)}</span>
          </span>
          {l.bid === null && (
            <Act onClick={() => doAct({ action: "cancel", lotId: l.id })} disabled={busy}>
              » Close
            </Act>
          )}
        </div>
      ))}
      <p className="text-zinc-500">Open an auction. Fee: {CITY.auctionFeePercent}% of the start price, at least 1 gold, never returned.</p>
      <KindChips keys={pickKeys} value={filter.kind} onChange={filter.setKind} />
      <select value={pick} onChange={(e) => setPick(e.target.value)} className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1">
        <option value="">— choose what to sell —</option>
        {shownItems.map((i) => (
          <option key={i.key} value={`i:${i.key}`}>
            {i.name} ×{i.quantity}
          </option>
        ))}
        {shownGear.map((g) => (
          <option key={g.id} value={`g:${g.id}`}>
            {g.name} +{g.power}
          </option>
        ))}
      </select>
      {(item || piece) && (
        <div className="flex flex-col gap-2">
          {item && (
            <label className="flex items-center gap-2">
              <span className="w-24 text-zinc-500">How many</span> <Num value={qty} onChange={setQty} placeholder={`${item.quantity}`} />
            </label>
          )}
          <label className="flex items-center gap-2">
            <span className="w-24 text-zinc-500">Start price</span> <Num value={start} onChange={setStart} placeholder="gold" />
          </label>
          <label className="flex items-center gap-2">
            <span className="w-24 text-zinc-500">Buyout</span> <Num value={buyout} onChange={setBuyout} placeholder="optional" />
          </label>
          <p>
            <span className="text-zinc-500">Runs for: </span>
            {CITY.auctionHours.map((h, i) => (
              <span key={h}>
                {i > 0 && " · "}
                <Act onClick={() => setHours(h)} disabled={hours === h}>
                  {h} h
                </Act>
              </span>
            ))}
          </p>
          <Act onClick={open} disabled={busy || !Number(start) || c.gold < fee}>
            » Open the auction (fee {fee} g)
          </Act>
        </div>
      )}
    </div>
  );
}
