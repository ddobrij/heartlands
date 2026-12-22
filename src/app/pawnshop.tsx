"use client";

// The Pawnshop: a counter of green baize behind brass bars (its look is in workshop.tsx).
// Tap a thing to lay it on the counter, see what the pawnbroker gives for it, then sell.

import { useState, type ReactNode } from "react";
import { GEAR_ICON, itemIcon } from "@/content/icons";
import type { ItemKey } from "@/content/items";
import { gearPawnPrice, pawnPrice } from "@/server/game/city";
import type { Props } from "./city";
import { GearDetails, ItemDetails } from "./item-details";
import { KindChips, useKindFilter } from "./kind-filter";
import { Icon } from "./ui";
import { Bench, Do, Empty, Heading, Outcome, Part, Rack, Small, Stepper, Tabs, Tray, Workshop, useAnswer } from "./workshop";

type Tab = "gear" | "things" | "elixirs";
const TABS: [Tab, string, string][] = [
  ["gear", "broadsword", "Gear"],
  ["things", "swap-bag", "Things"],
  ["elixirs", "round-potion", "Elixirs"],
];

type Room = Pick<Props, "c" | "busy" | "act"> & { here: (at: string) => ReactNode; setAt: (at: string | null) => void };

function Coins({ gold }: { gold: number }) {
  return (
    <span className="font-bold whitespace-nowrap text-amber-300 tabular-nums">
      <Icon name="two-coins" size="1em" className="mr-1" />
      <span>{gold}</span>
    </span>
  );
}

export function Pawnshop({ c, busy, act, messages }: Props) {
  const gear = c.gear.some((g) => !g.equipped && !g.listed);
  const [tab, setTab] = useState<Tab>(gear ? "gear" : c.items.length === 0 && c.elixirs.length > 0 ? "elixirs" : "things");
  const { setAt, here } = useAnswer(busy, messages);
  const room: Room = { c, busy, act, here, setAt };
  return (
    <Workshop
      master="pawnshop"
      name="Pawnshop"
      words="Brass bars, green baize, a pair of scales that never quite agree. “I buy anything. I pay little.”"
      skills={[
        ["Trading", c.skills.trading],
        ["To prices", `+${c.skills.trading}%`],
        ["Your gold", <Coins key="gold" gold={c.gold} />],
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
      {tab === "gear" && <GearSale {...room} />}
      {tab === "things" && <ThingSale {...room} />}
      {tab === "elixirs" && <ElixirSale {...room} />}
    </Workshop>
  );
}

const Bare = () => <p className="text-sm text-zinc-400">The counter is bare. Tap a thing above.</p>;

/** Gear is sold one piece at a time, the dearest on top. */
function GearSale({ c, busy, act, here, setAt }: Room) {
  const [picked, setPicked] = useState<string | null>(null);
  const [about, setAbout] = useState(false);
  const priceOf = (g: { power: number }) => gearPawnPrice(g.power, c.skills.trading);
  const pieces = c.gear.filter((g) => !g.equipped && !g.listed).sort((a, b) => b.power - a.power);
  const piece = pieces.find((g) => g.id === picked) ?? null;
  const nameOf = (g: (typeof pieces)[number]) => `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade ? ` +${g.grade}` : ""}`;
  const dear = !!piece && (piece.gems.length > 0 || Object.keys(piece.bonus).length > 0);

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading title="Gear" note="Worn gear and gear on the market cannot be sold here." />
      {pieces.length === 0 ? (
        <Empty>No spare gear in your bag.</Empty>
      ) : (
        <Rack
          pieces={pieces.map((g) => ({ id: g.id, kind: g.kind, name: nameOf(g), notes: [`power ${g.power}`, `level ${g.level}`], side: <Coins gold={priceOf(g)} /> }))}
          picked={piece?.id}
          onPick={(id) => {
            setPicked(id === piece?.id ? null : id);
            setAbout(false);
            setAt(null);
          }}
        />
      )}
      {pieces.length === 0 ? (
        here("gear")
      ) : (
        <Bench awake={!!piece}>
          <p className="font-bold text-zinc-100">On the counter</p>
          {!piece && <Bare />}
          {piece && (
            <>
              <div className="flex items-center justify-between gap-2">
                <Outcome icon={GEAR_ICON[piece.kind] ?? "swap-bag"} name={nameOf(piece)}>
                  <span>{`level ${piece.level}`}</span>
                </Outcome>
                <Small onClick={() => setAbout(!about)}>What is it?</Small>
              </div>
              {about && <GearDetails g={piece} heroLevel={c.level} onClose={() => setAbout(false)} />}
              {dear && <p className="text-sm text-rose-300">He pays for power only: stones and bonuses add nothing to the price.</p>}
              <Part>
                <Do
                  disabled={busy}
                  onClick={async () => {
                    setAt("gear");
                    if (await act("/api/pawnshop", { gearId: piece.id })) {
                      setPicked(null);
                      setAbout(false);
                    }
                  }}
                >
                  <SellFor gold={priceOf(piece)} />
                </Do>
              </Part>
            </>
          )}
          {here("gear")}
        </Bench>
      )}
    </section>
  );
}

function SellFor({ gold }: { gold: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span>Sell</span>
      <Coins gold={gold} />
    </span>
  );
}

function ThingSale({ c, busy, act, here, setAt }: Room) {
  const filter = useKindFilter();
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading title="Things" note="Tap a thing to lay it on the counter, tap again to add one more." />
      {c.items.length > 0 && <KindChips pills keys={c.items.map((i) => i.key)} value={filter.kind} onChange={filter.setKind} />}
      <Stacks
        at="things"
        stacks={filter.keep(c.items, (i) => i.key).map((i) => ({ ...i, price: pawnPrice(i.key as ItemKey, c.skills.trading) }))}
        empty="Nothing in your bag to sell."
        busy={busy}
        here={here}
        setAt={setAt}
        onSell={(item, quantity) => act("/api/pawnshop", { item, quantity })}
        about={(i, close) => <ItemDetails i={{ ...i, description: c.items.find((x) => x.key === i.key)?.description ?? "" }} known={c.spells} heroLevel={c.level} onClose={close} />}
      />
    </section>
  );
}

function ElixirSale({ c, busy, act, here, setAt }: Room) {
  const vials = new Set(c.elixirs.filter((e) => e.poison > 0).map((e) => e.id));
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading title="Elixirs" note="Tap a thing to lay it on the counter, tap again to add one more." />
      <Stacks
        at="elixirs"
        stacks={c.elixirs.map((e) => ({ key: e.id, name: e.name, quantity: e.quantity, price: e.price }))}
        empty="No elixirs in your first-aid kit."
        iconOf={(id) => (vials.has(id) ? { name: "poison-bottle", tint: "text-lime-500" } : { name: "round-potion", tint: "text-pink-300" })}
        busy={busy}
        here={here}
        setAt={setAt}
        onSell={(id, quantity) => act("/api/elixir", { id, action: "sell", quantity })}
      />
    </section>
  );
}

type Stack = { key: string; name: string; quantity: number; price: number };

/** Things that come in stacks: one kind on the counter at a time, as many as you like. */
function Stacks({ at, stacks, empty, iconOf, busy, here, setAt, onSell, about }: Pick<Room, "busy" | "here" | "setAt"> & {
  at: Tab;
  stacks: Stack[];
  empty: string;
  /** The picture, when the item list does not know the thing (elixirs). */
  iconOf?: (key: string) => { name: string; tint: string };
  onSell: (key: string, quantity: number) => Promise<boolean>;
  /** The full card of a thing, when it has one. */
  about?: (thing: Stack, close: () => void) => ReactNode;
}) {
  const [picked, setPicked] = useState<{ key: string; n: number } | null>(null);
  const [open, setOpen] = useState(false);
  const thing = stacks.find((s) => s.key === picked?.key) ?? null;
  const n = thing && picked ? Math.min(picked.n, thing.quantity) : 0;
  const icon = thing && (iconOf ?? itemIcon)(thing.key);
  const priceOf = (key: string) => stacks.find((s) => s.key === key)?.price ?? 0;
  if (stacks.length === 0)
    return (
      <>
        <Empty>{empty}</Empty>
        {here(at)}
      </>
    );
  return (
    <>
      <Tray
        things={stacks}
        taken={thing ? { [thing.key]: n } : {}}
        onTap={(key) => {
          const same = key === thing?.key;
          setPicked({ key, n: same ? Math.min(n + 1, thing.quantity) : 1 });
          if (!same) setOpen(false);
          setAt(null);
        }}
        iconOf={iconOf}
        note={(key) => <Coins gold={priceOf(key)} />}
      />
      <Bench awake={!!thing}>
        <p className="font-bold text-zinc-100">On the counter</p>
        {!thing && <Bare />}
        {thing && (
          <>
            <div className="flex items-center justify-between gap-2">
              <Outcome icon={icon!.name} tint={icon!.tint} name={thing.name}>
                <span>{`${thing.price} gold each`}</span>
              </Outcome>
              {about && <Small onClick={() => setOpen(!open)}>What is it?</Small>}
            </div>
            {about && open && about(thing, () => setOpen(false))}
            <Part>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-zinc-400">How many?</span>
                <Stepper value={n} min={1} max={thing.quantity} onChange={(next) => setPicked({ key: thing.key, n: next })} />
              </div>
              <Do
                disabled={busy}
                onClick={async () => {
                  setAt(at);
                  // What is left of the stack stays on the counter, one piece of it.
                  if (await onSell(thing.key, n)) setPicked({ key: thing.key, n: 1 });
                }}
              >
                <SellFor gold={thing.price * n} />
              </Do>
            </Part>
          </>
        )}
        {here(at)}
      </Bench>
    </>
  );
}
