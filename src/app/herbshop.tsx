"use client";

// The Herbalist's Stall: a counter with sprigs of herbs and a shelf of bottles.
// Tap a thing to take it in hand: what it does, how many, and one Buy button.

import { useState, type ReactNode } from "react";
import { ELIXIR_LABEL, type ElixirPart } from "@/content/alchemy";
import { fitsInBag } from "@/content/bag";
import { ITEMS, type ItemDef } from "@/content/items";
import { itemIcon } from "@/content/icons";
import { SHOP_GOODS, goodName, type ShopGood } from "@/content/shop";
import { goodPrice } from "@/server/game/shop-rules";
import type { Props } from "./city";
import { Bottle, Sprig } from "./herb-art";
import { Icon } from "./ui";

type HerbGood = Extract<ShopGood, { kind: "item" }>;
type ElixirGood = Extract<ShopGood, { kind: "elixir" }>;

const HERBS = SHOP_GOODS.filter((g): g is HerbGood => g.kind === "item");
/** One shelf per power, the smallest bottle first. */
const SHELVES = (["life", "mana", "stamina"] as const).map((part) => ({
  part,
  goods: SHOP_GOODS.filter((g): g is ElixirGood => g.kind === "elixir" && !!g.stats[part]).sort((a, b) => a.stats[part]! - b.stats[part]!),
}));
const PART_TINT: Partial<Record<ElixirPart, string>> = { life: "text-red-300", mana: "text-sky-300", stamina: "text-lime-300" };

/** Herbs in pairs, so the opened one unfolds right under its own row. */
const ROWS = Array.from({ length: Math.ceil(HERBS.length / 2) }, (_, i) => HERBS.slice(i * 2, i * 2 + 2));

const herbOf = (g: HerbGood) => (ITEMS[g.item] as ItemDef).herb!;

/** "Life +20", in the colour of the power. */
function Power({ good }: { good: ShopGood }) {
  if (good.kind === "item") {
    const { kind, power } = herbOf(good);
    return (
      <span className={itemIcon(good.item).tint}>
        <span>{kind === "poison" ? "Poison" : ELIXIR_LABEL[kind]}</span> {kind === "poison" ? Math.abs(power) : `+${power}`}
      </span>
    );
  }
  const [part, value] = Object.entries(good.stats)[0] as [ElixirPart, number];
  return (
    <span className={PART_TINT[part]}>
      <span>{ELIXIR_LABEL[part]}</span> +{value}
    </span>
  );
}

function Price({ gold, poor }: { gold: number; poor: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${poor ? "text-zinc-500" : "text-amber-300"}`}>
      <Icon name="two-coins" size="1em" />
      {gold}
    </span>
  );
}

function Heading({ title, note }: { title: string; note: string }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 font-bold text-emerald-300">
        <span>{title}</span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-emerald-700/70 to-transparent" />
      </h3>
      <p className="text-xs text-zinc-500">{note}</p>
    </div>
  );
}

export function HerbShop({ c, busy, act, messages }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [amount, setAmount] = useState(1);
  /** Which good the last answer belongs to: it shows in that good's panel (null: nothing bought yet). */
  const [bought, setBought] = useState<string | null>(null);

  const leftOf = (g: ShopGood) => Math.max(0, g.perDay - (c.shopBought[g.key] ?? 0));
  const pick = (key: string) => {
    setOpen(open === key ? null : key);
    setAmount(1);
    // An old answer goes away with its panel; it does not jump to the top.
    setBought((b) => (b === null ? null : ""));
  };
  /** The look of a thing on the counter: picked, sold out or plain. */
  const tile = (g: ShopGood) =>
    `rounded-xl border transition active:scale-[0.98] ${
      open === g.key ? "border-emerald-400 bg-emerald-950/70" : "border-emerald-900/60 bg-emerald-950/25 hover:border-emerald-600"
    } ${leftOf(g) === 0 ? "opacity-45" : ""}`;
  const priceOrGone = (g: ShopGood) => (leftOf(g) === 0 ? <span className="text-zinc-400">Sold out</span> : <Price gold={goodPrice(g)} poor={c.gold < goodPrice(g)} />);

  /** The thing in hand: what it does, how many to take, Buy. */
  const panel = (g: ShopGood) => {
    const price = goodPrice(g);
    const left = leftOf(g);
    const canPay = Math.min(left, Math.floor(c.gold / price));
    // Herbs go into the bag: no more than it has room for (1 when it is full: the answer then says why).
    const max = g.kind === "item" && canPay > 0 ? Math.max(1, fitsInBag(c.bag, g.item, canPay)) : canPay;
    const n = Math.max(1, Math.min(amount, max));
    const fight = g.kind === "item" && ["attack", "defense"].includes(herbOf(g).kind);
    const round = "size-10 shrink-0 rounded-full border border-emerald-700 bg-emerald-950/60 text-lg font-bold text-emerald-200 active:scale-95 disabled:opacity-30";
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-600/60 bg-gradient-to-b from-emerald-950/80 to-zinc-950/40 p-3">
        <div>
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-bold text-zinc-100">{goodName(g)}</span>
            <span className="text-xs text-zinc-400">{`${left} left today`}</span>
          </p>
          <p className="text-sm">
            <Power good={g} />
            {fight && <span className="text-zinc-400"> for the next fight</span>}
          </p>
          {g.kind === "item" && <p className="mt-1 text-xs text-zinc-400 italic">{ITEMS[g.item].description}</p>}
        </div>
        {left > 0 && max === 0 && <p className="text-sm text-rose-300">Not enough gold.</p>}
        {max > 0 && (
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Less" className={round} disabled={n <= 1} onClick={() => setAmount(n - 1)}>
              −
            </button>
            <span className="w-7 text-center text-lg font-bold text-zinc-100 tabular-nums">{n}</span>
            <button type="button" aria-label="More" className={round} disabled={n >= max} onClick={() => setAmount(n + 1)}>
              +
            </button>
            <button type="button" className="h-10 px-1 text-xs text-emerald-300 disabled:opacity-30" disabled={n >= max} onClick={() => setAmount(max)}>
              Max
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBought(g.key);
                void act("/api/shop", { good: g.key, quantity: n });
              }}
              className="flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-amber-500 bg-amber-950 px-2 font-bold text-amber-200 active:scale-95 disabled:opacity-40"
            >
              <span>Buy</span>
              <Price gold={price * n} poor={false} />
            </button>
          </div>
        )}
        {bought === g.key && messages}
      </div>
    );
  };
  const panelIn = (goods: ShopGood[]): ReactNode => {
    const g = goods.find((x) => x.key === open);
    return g ? panel(g) : null;
  };

  return (
    <div className="flex flex-col gap-5">
      {/* The stall: bundles drying under the beam, the herbalist's words, your purse. */}
      <header className="overflow-hidden rounded-xl border border-emerald-800/60 bg-gradient-to-b from-emerald-950/70 to-zinc-950/30">
        <div aria-hidden className="h-2" style={{ background: "linear-gradient(#8a5a30, #5d3a1c)" }} />
        <div aria-hidden className="flex justify-around px-3">
          {HERBS.map((g, i) => (
            <span key={g.key} className="flex flex-col items-center">
              <span className="w-px" style={{ height: i % 2 ? 12 : 5, background: "#a9743f" }} />
              <Sprig herb={g.item} className="size-8 rotate-180" />
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 p-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold text-emerald-200">Herbalist&apos;s Stall</h2>
            <span title="Your gold">
              <Price gold={c.gold} poor={false} />
            </span>
          </div>
          <p className="text-sm text-zinc-300 italic">Dry bundles rustle overhead, and it smells of mint and honey.</p>
          <p className="text-xs text-zinc-500">Dearer than gathering and brewing it yourself. Fresh stock at midnight UTC.</p>
        </div>
      </header>
      {bought === null && messages}

      <section className="flex flex-col gap-2">
        <Heading title="Herbs" note="Eat them as they are or save them for the cauldron." />
        {ROWS.map((row) => (
          <div key={row[0].key} className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              {row.map((g) => (
                <button key={g.key} type="button" aria-expanded={open === g.key} onClick={() => pick(g.key)} className={`flex items-center gap-2 p-2 text-left ${tile(g)}`}>
                  <Sprig herb={g.item} className="size-11" />
                  <span className="flex min-w-0 flex-col text-xs">
                    <span className="text-[13px] leading-tight font-bold text-zinc-100">{goodName(g)}</span>
                    <Power good={g} />
                    {priceOrGone(g)}
                  </span>
                </button>
              ))}
            </div>
            {panelIn(row)}
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <Heading title="Elixirs" note="The bigger the bottle, the more it gives back." />
        {SHELVES.map(({ part, goods }) => (
          <div key={part} className="flex flex-col gap-2">
            <p className={`text-sm font-bold ${PART_TINT[part]}`}>{ELIXIR_LABEL[part]}</p>
            <div>
              <div className="grid grid-cols-3 gap-2">
                {goods.map((g, i) => (
                  <button
                    key={g.key}
                    type="button"
                    aria-label={goodName(g)}
                    aria-expanded={open === g.key}
                    onClick={() => pick(g.key)}
                    className={`flex flex-col items-center gap-0.5 rounded-b-none px-1 pt-2 pb-1.5 text-sm ${tile(g)}`}
                  >
                    <Bottle part={part} size={i} className="size-14" />
                    <span className={`font-bold ${PART_TINT[part]}`}>+{g.stats[part]}</span>
                    {priceOrGone(g)}
                  </button>
                ))}
              </div>
              <div aria-hidden className="h-1.5 rounded-b" style={{ background: "linear-gradient(#8a5a30, #5d3a1c)" }} />
            </div>
            {panelIn(goods)}
          </div>
        ))}
      </section>

      <p className="text-xs text-zinc-500">Sell your own herbs at the Pawnshop.</p>
    </div>
  );
}
