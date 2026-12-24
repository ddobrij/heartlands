"use client";

// Wanderer's Rest: a common room on a rainy night (its look is in workshop.tsx, the picture in town-art.tsx).
// A bench where newcomers sleep for free, and the shared chest: take a thing out or leave one inside.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { fitsInBag } from "@/content/bag";
import { CITY } from "@/content/city";
import type { CharacterView } from "@/server/game/character-view";
import { WornNote, type Props } from "./city";
import { getJson } from "./lib/api";
import { RestScene } from "./town-art";
import { Icon } from "./ui";
import { OwnInHand, OwnTray, ownGoods, type Own } from "./wares";
import { Bench, Do, Empty, Heading, Part, Stepper, Tabs, Workshop, useAnswer } from "./workshop";

type ChestData = {
  items: { key: string; name: string; quantity: number }[];
  gear: CharacterView["bankGear"][number][];
};

type Side = "take" | "put";
const SIDES: [Side, string, string][] = [
  ["take", "swap-bag", "Take from the chest"],
  ["put", "backpack", "Leave for others"],
];

const POWERS = [
  { label: "Life", text: "text-red-300", bar: "bg-red-500", of: (c: CharacterView) => [c.hp, c.maxHp] },
  { label: "Mana", text: "text-sky-300", bar: "bg-sky-500", of: (c: CharacterView) => [c.mana, c.maxMana] },
  { label: "Stamina", text: "text-lime-300", bar: "bg-lime-500", of: (c: CharacterView) => [c.stamina, c.maxStamina] },
];

/** What lies in the chest, as goods for the tray: gear first, the lowest level on top. */
const chestGoods = (d: ChestData): Own[] => [
  ...[...d.gear].sort((a, b) => a.level - b.level).map((g) => ({ id: `g:${g.id}`, name: g.name, item: null, gear: g, quantity: 1, pawn: 0, what: { gearId: g.id } })),
  ...d.items.map((i) => ({ id: `i:${i.key}`, name: i.name, item: i.key, gear: null, quantity: i.quantity, pawn: 0, what: { item: i.key } })),
];

export function Shelter({ c, busy, act, messages }: Props) {
  const queryClient = useQueryClient();
  const chest = useQuery({ queryKey: ["chest"], queryFn: () => getJson<ChestData>("/api/shelter") });
  const [side, setSide] = useState<Side>("take");
  const { setAt, here } = useAnswer(busy, messages);
  const inChest = chest.data ? chest.data.gear.length + chest.data.items.reduce((sum, i) => sum + i.quantity, 0) : null;

  const move = async (own: Own, quantity: number) => {
    setAt("chest");
    const body = "gearId" in own.what ? { action: `${side}_gear`, ...own.what } : { action: side, ...own.what, quantity };
    const ok = await act("/api/shelter", body);
    // Even a refusal may mean that someone was quicker: look into the chest again.
    void queryClient.invalidateQueries({ queryKey: ["chest"] });
    return ok;
  };

  return (
    <Workshop
      master="shelter"
      name="Wanderer's Rest"
      words="Rain on the shutters, a fire that never goes out. Nobody here asks where you came from."
      scene={<RestScene />}
      skills={[["Things in the chest", inChest ?? "…"]]}
    >
      <Rest c={c} busy={busy} here={here} onRest={() => { setAt("rest"); void act("/api/shelter", { action: "rest" }); }} />

      <section className="flex min-w-0 flex-col gap-3">
        <Heading title="Shared chest" note="Veterans leave things here for newcomers. Take what you need." />
        <Tabs
          tabs={SIDES}
          tab={side}
          onTab={(next) => {
            setSide(next);
            setAt(null);
          }}
        />
        {side === "put" ? (
          <Goods key="put" side="put" goods={ownGoods(c, false)} c={c} busy={busy} here={here} onTouch={() => setAt(null)} onMove={move} />
        ) : chest.data ? (
          <Goods key="take" side="take" goods={chestGoods(chest.data)} c={c} busy={busy} here={here} onTouch={() => setAt(null)} onMove={move} />
        ) : (
          <Empty>{chest.isError ? "The lid is stuck. Come back in a minute." : "The lid creaks open…"}</Empty>
        )}
        {side === "put" && <WornNote c={c} />}
      </section>
    </Workshop>
  );
}

/** The free bench: what it gives back, and the button. */
function Rest({ c, busy, here, onRest }: Pick<Props, "c" | "busy"> & { here: (at: string) => ReactNode; onRest: () => void }) {
  if (c.level > CITY.shelterRestMaxLevel)
    return (
      <section className="flex flex-col gap-2">
        <Heading title="Free bench" />
        <p className="flex items-center gap-3 text-sm text-zinc-400">
          <Icon name="bed" size="1.6rem" className="text-zinc-500" />
          <span>{`The bench is kept for newcomers up to level ${CITY.shelterRestMaxLevel}. You can sit by the fire, and the chest is open to all.`}</span>
        </p>
      </section>
    );
  const rested = POWERS.every((p) => p.of(c)[0] >= p.of(c)[1]);
  return (
    <section className="flex flex-col gap-3">
      <Heading title="Free bench" note={`For newcomers up to level ${CITY.shelterRestMaxLevel}: a nap brings everything back at once.`} />
      <Bench awake={false}>
        <div className="grid grid-cols-3 gap-3">
          {POWERS.map((p) => {
            const [now, max] = p.of(c);
            return (
              <div key={p.label} className="flex min-w-0 flex-col gap-1 text-xs">
                <span className={`font-bold ${p.text}`}>{p.label}</span>
                <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
                  <span className={`block h-full rounded-full ${p.bar}`} style={{ width: `${Math.min(100, (now / Math.max(1, max)) * 100)}%` }} />
                </span>
                <span className="text-zinc-400 tabular-nums">
                  {now} / {max}
                </span>
              </div>
            );
          })}
        </div>
        <Do disabled={busy || rested} onClick={onRest}>
          {rested ? "You are fully rested" : "Nap on the bench"}
        </Do>
        {here("rest")}
      </Bench>
    </section>
  );
}

/** One side of the chest: tap a thing, choose how many, move it. */
function Goods({ side, goods, c, busy, here, onTouch, onMove }: Pick<Props, "c" | "busy"> & {
  side: Side;
  goods: Own[];
  here: (at: string) => ReactNode;
  /** Another thing is touched: the last answer goes away. */
  onTouch: () => void;
  onMove: (own: Own, quantity: number) => Promise<boolean>;
}) {
  const [picked, setPicked] = useState<{ id: string; n: number } | null>(null);
  const [about, setAbout] = useState(false);
  const own = goods.find((g) => g.id === picked?.id) ?? null;
  /** The most to choose: out of the chest no more than the bag has room for (1 when it is full: the answer then says why). */
  const most = (o: Own) => (side === "take" && o.item ? Math.max(1, fitsInBag(c.bag, o.item, o.quantity)) : o.quantity);
  const n = own && picked ? Math.min(picked.n, most(own)) : 0;
  const answer = here("chest");
  return (
    <>
      <OwnTray
        goods={goods}
        picked={own?.id ?? null}
        taken={n}
        hero={c.level}
        empty={side === "take" ? "The chest is empty." : "Your bag is empty."}
        onPick={(id) => {
          const same = own?.id === id;
          setPicked({ id, n: same ? Math.min(n + 1, most(own)) : 1 });
          if (!same) setAbout(false);
          onTouch();
        }}
      />
      {(goods.length > 0 || answer) && (
        <Bench awake={!!own}>
          {!own && !answer && <p className="text-sm text-zinc-400">{side === "take" ? "Tap a thing in the chest." : "Tap a thing from your bag."}</p>}
          {own && (
            <>
              <OwnInHand
                own={own}
                c={c}
                about={about}
                setAbout={setAbout}
                where={side === "take" ? "in the chest" : "in the bag"}
                count={side === "take" ? `in the chest: ${own.quantity}` : undefined}
              />
              {side === "take" && own.gear && own.gear.level > c.level && <p className="text-sm text-rose-300">{`You can wear it from level ${own.gear.level}.`}</p>}
              <Part>
                {own.quantity > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-zinc-400">How many?</span>
                    <Stepper value={n} min={1} max={most(own)} onChange={(next) => setPicked({ id: own.id, n: next })} />
                  </div>
                )}
                <Do
                  disabled={busy}
                  onClick={async () => {
                    if (await onMove(own, n)) {
                      setPicked(null);
                      setAbout(false);
                    }
                  }}
                >
                  {side === "take" ? "Take" : "Leave in the chest"}
                </Do>
              </Part>
            </>
          )}
          {answer}
        </Bench>
      )}
    </>
  );
}
