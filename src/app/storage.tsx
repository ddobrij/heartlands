"use client";

// A vault or a chest (the bank, a house): two tabs, "what is kept here" and "what you carry", each one
// list where every thing shows its level and what it gives at a glance. Tap a row for the full card;
// the button on the row moves it at once (a whole stack), the card lets you pick how many.

import { useState, type ReactNode } from "react";
import type { CharacterView } from "@/server/game/character-view";
import { fitsInBag } from "@/content/bag";
import { GEAR, type GearKind } from "@/content/smithing";
import { GEAR_ICON, itemIcon, type IconRef } from "@/content/icons";
import { ITEMS, type ItemDef } from "@/content/items";
import { STAT_LABEL } from "@/content/jewels";
import { SPELLS, scrollSpell } from "@/content/spells";
import { foodOf, foodText } from "@/content/food";
import { ELIXIR_KEY, GEAR_KEY, KIND_LABEL, VIAL_KEY, itemKind } from "@/content/item-kinds";
import { bonusText, isUnique, setStats, wornStats } from "@/server/game/jewels";
import { KindChips, type KindChoice } from "./kind-filter";
import { Card, GearDetails, ItemDetails, METAL_TONE, Row as InfoRow } from "./item-details";
import { useNameMatch } from "./translator";
import { Icon, Meter } from "./ui";
import { ScrollDown } from "./scroll-down";

type GearView = CharacterView["gear"][number];
type ElixirView = CharacterView["elixirs"][number];
export type StoredItem = { key: string; name: string; quantity: number; description?: string; price?: number };
export type Shelf = { items: StoredItem[]; gear: GearView[]; elixirs: ElixirView[] };
export type Mover = {
  item: (key: string, quantity: number) => Promise<unknown> | unknown;
  gear: (id: string) => Promise<unknown> | unknown;
  elixir: (id: string, quantity: number) => Promise<unknown> | unknown;
};

type Sort = "kind" | "level" | "name";
type Side = "kept" | "bag";

type Line = {
  id: string;
  /** Key for the kind filter. */
  kindKey: string;
  name: string;
  icon: IconRef | "elixir" | "vial";
  color?: string;
  quantity: number;
  /** How many of them there is room for, when they go into the bag ("half" and "all" fill in no more). */
  fits?: number;
  /** Needed level, when the thing has one (gear, rings, scrolls, gems to set). */
  level: number;
  /** What it gives, one short line. */
  facts: ReactNode;
  broken?: boolean;
  move: (n: number) => Promise<unknown> | unknown;
  card: (close: () => void) => ReactNode;
};

const ORDER = new Map(KIND_LABEL.map(([k], i) => [k, i]));
const itemDef = (key: string) => (ITEMS as Record<string, ItemDef>)[key];

/** "Strength +15, Life +20" with each part in its own span, so each is translated. */
function Parts({ text }: { text: string }) {
  return (
    <>
      {text.split(", ").map((p, i) => (
        <span key={i}>
          {i > 0 && ", "}
          <span>{p}</span>
        </span>
      ))}
    </>
  );
}

/** The level mark: red when the hero is too young for it. */
function Lvl({ n, hero }: { n: number; hero: number }) {
  return <span className={n > hero ? "font-semibold text-rose-400" : "text-zinc-300"}>{`lvl ${n}`}</span>;
}

export function gearLine(g: GearView, hero: number, where: string, move: Mover["gear"]): Line {
  const def = GEAR[g.kind as GearKind];
  const broken = g.durability <= 0;
  const bonus = Object.keys(g.bonus).length > 0;
  const tired = !broken && g.durability / Math.max(1, g.maxDurability) < 0.25;
  return {
    id: `g:${g.id}`,
    kindKey: GEAR_KEY,
    name: (g.title ? `«${g.title}» ` : "") + g.name + (g.grade ? ` +${g.grade}` : ""),
    icon: { name: GEAR_ICON[g.kind] ?? "broadsword", tint: broken ? "text-red-400" : bonus ? "text-violet-300" : "text-zinc-300" },
    color: bonus ? "text-violet-300" : undefined,
    quantity: 1,
    level: g.level,
    broken,
    facts: (
      <>
        <Lvl n={g.level} hero={hero} />
        {def && (
          <>
            {" · "}
            <span className="text-amber-300">
              <span>{STAT_LABEL[def.stat]}</span> +{g.power}
            </span>
          </>
        )}
        {bonus && (
          <span className="text-violet-300">
            {" · "}
            <Parts text={bonusText(g.bonus)} />
          </span>
        )}
        {g.gems.length > 0 && <span className="text-violet-400">{` · ◆${g.gems.length}`}</span>}
        {g.tempered > 0 && <span className="text-sky-300">{` · ⚒${g.tempered}`}</span>}
        {g.poison > 0 && <span className="text-lime-400">{` · ☠${g.poison}`}</span>}
        <span className={broken ? "font-semibold text-rose-400" : tired ? "text-amber-400" : "text-zinc-500"}>
          {` · ${g.durability}/${g.maxDurability}`}
        </span>
      </>
    ),
    move: () => move(g.id),
    card: (close) => <GearDetails g={g} heroLevel={hero} onClose={close} where={where} />,
  };
}

/** The level a thing asks for, if any. */
function itemLevel(key: string): number {
  const worn = wornStats(key);
  if (worn) return worn.level;
  const spell = scrollSpell(key);
  if (spell) return SPELLS[spell].level;
  return setStats(key)?.level ?? 0;
}

export function itemFacts(i: StoredItem, hero: number, known: string[]): ReactNode {
  const def = itemDef(i.key);
  const worn = wornStats(i.key);
  const gem = setStats(i.key);
  const spell = scrollSpell(i.key);
  const food = foodOf(i.key);
  if (worn)
    return (
      <>
        <Lvl n={worn.level} hero={hero} />
        {" · "}
        <span className="text-amber-300">
          <Parts text={bonusText(worn.bonus)} />
        </span>
        {isUnique(i.key) && <span className="text-violet-300"> · unique</span>}
      </>
    );
  if (gem)
    return (
      <>
        <Lvl n={gem.level} hero={hero} />
        {" · "}
        <span className="text-violet-300">
          <span>{STAT_LABEL[gem.stat]}</span> +{gem.bonus}
        </span>
      </>
    );
  if (spell)
    return (
      <>
        <Lvl n={SPELLS[spell].level} hero={hero} />
        {" · "}
        <span className="text-violet-300">{SPELLS[spell].name}</span>
        {known.includes(spell) && <span className="text-zinc-500"> · you know it</span>}
      </>
    );
  if (def?.metal)
    return (
      <span className={METAL_TONE[def.metal.kind]}>
        <span>{def.metal.kind === "any" ? "Attack and defense" : STAT_LABEL[def.metal.kind]}</span> +{def.metal.power}
      </span>
    );
  if (food) return <span className="text-emerald-400/80">{foodText(food)}</span>;
  if (def?.herb) return <span className={def.herb.kind === "poison" ? "text-lime-400" : "text-emerald-300"}>{`Elixir +${def.herb.power}`}</span>;
  if (def?.wood !== undefined) return <span className="text-amber-500">{`Wood quality ${def.wood}`}</span>;
  if (def?.hide !== undefined) return <span className="text-amber-500">{`Leather quality ${def.hide}`}</span>;
  if (def?.nut !== undefined) return <span>{`Oil strength ${def.nut}`}</span>;
  return <span>{`${def?.price ?? 0} gold each at the pawnshop`}</span>;
}

/** Herbs green, wood brown, metals red, gems violet. */
function itemColor(key: string) {
  const def = itemDef(key);
  if (!def) return "";
  if (def.herb) return def.herb.kind === "poison" ? "text-lime-400" : "text-emerald-400";
  if (def.wood) return "text-amber-600";
  if (def.metal) return "text-red-400";
  if (def.gem || def.wear) return "text-violet-300";
  return "";
}

function itemLine(i: StoredItem, hero: number, known: string[], countLabel: string, move: Mover["item"]): Line {
  const def = itemDef(i.key);
  return {
    id: `i:${i.key}`,
    kindKey: i.key,
    name: i.name,
    icon: itemIcon(i.key),
    color: itemColor(i.key),
    quantity: i.quantity,
    level: itemLevel(i.key),
    facts: itemFacts(i, hero, known),
    move: (n) => move(i.key, n),
    card: (close) => (
      <ItemDetails
        i={{ key: i.key, name: i.name, description: i.description ?? def?.description ?? "", price: i.price ?? def?.price ?? 0, quantity: i.quantity }}
        known={known}
        heroLevel={hero}
        countLabel={countLabel}
        onClose={close}
      />
    ),
  };
}

const ELIXIR_STATS = [
  ["life", "Life"],
  ["mana", "Mana"],
  ["attack", "Attack"],
  ["defense", "Defense"],
  ["stamina", "Stamina"],
] as const;

function elixirFacts(e: ElixirView) {
  if (e.poison > 0) return `Poison ${e.poison}`;
  return ELIXIR_STATS.filter(([k]) => e[k] > 0)
    .map(([k, label]) => `${label} +${e[k]}`)
    .join(", ");
}

function elixirLine(e: ElixirView, countLabel: string, move: Mover["elixir"]): Line {
  const vial = e.poison > 0;
  return {
    id: `e:${e.id}`,
    kindKey: vial ? VIAL_KEY : ELIXIR_KEY,
    name: e.name,
    icon: vial ? "vial" : "elixir",
    color: vial ? "text-lime-400" : "text-emerald-300",
    quantity: e.quantity,
    level: 0,
    facts: (
      <span className={vial ? "text-lime-400" : "text-emerald-300"}>
        <Parts text={elixirFacts(e)} />
      </span>
    ),
    move: (n) => move(e.id, n),
    card: (close) => (
      <Card onClose={close}>
        <InfoRow label={countLabel}>×{e.quantity}</InfoRow>
        {vial ? (
          <InfoRow label="Poison" tone="text-lime-400">
            {e.poison}
          </InfoRow>
        ) : (
          ELIXIR_STATS.filter(([k]) => e[k] > 0).map(([k, label]) => (
            <InfoRow key={k} label={label} tone="text-emerald-300">
              +{e[k]}
            </InfoRow>
          ))
        )}
        <InfoRow label="Pawnshop price" tone="text-amber-300">
          {e.quantity > 1 ? `${e.price} each, ${e.price * e.quantity} for all` : e.price}
        </InfoRow>
        <p className="pt-1.5 text-xs text-zinc-400">{vial ? "Throw it at a foe in a fight." : "Drink it from the first-aid kit."}</p>
      </Card>
    ),
  };
}

function sortLines(lines: Line[], sort: Sort) {
  const byName = (a: Line, b: Line) => a.name.localeCompare(b.name);
  if (sort === "name") return [...lines].sort(byName);
  // Highest level on top; among equals gear first, then the filter's order of kinds.
  if (sort === "level") return [...lines].sort((a, b) => b.level - a.level || (ORDER.get(itemKind(a.kindKey)) ?? 99) - (ORDER.get(itemKind(b.kindKey)) ?? 99) || byName(a, b));
  // By kind: gear first (strongest level first), then the filter's order of kinds.
  return [...lines].sort(
    (a, b) =>
      (ORDER.get(itemKind(a.kindKey)) ?? 99) - (ORDER.get(itemKind(b.kindKey)) ?? 99) ||
      (a.kindKey === GEAR_KEY ? b.level - a.level : 0) ||
      byName(a, b),
  );
}

/** How many: a box, quick "half / all" chips (never more than there is room for) and the button. */
function HowMany({ max, fits = max, label, busy, onDo }: { max: number; fits?: number; label: string; busy: boolean; onDo: (n: number) => void }) {
  const [v, setV] = useState("");
  const n = Math.min(max, Number(v || 1));
  const chip = "h-8 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 text-xs text-zinc-300 hover:border-sky-500";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input
        inputMode="numeric"
        aria-label="How many"
        className="h-8 w-16 rounded-md border border-zinc-700 bg-zinc-950 px-2 text-center text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
        value={v}
        placeholder="1"
        onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 7))}
      />
      {max > 2 && (
        <button type="button" className={chip} onClick={() => setV(String(Math.min(fits, Math.floor(max / 2))))}>
          half
        </button>
      )}
      <button type="button" className={chip} onClick={() => setV(String(Math.min(fits, max)))}>
        all
      </button>
      <button
        type="button"
        disabled={busy || n < 1}
        onClick={() => {
          onDo(n);
          setV("");
        }}
        className="h-8 flex-1 rounded-md border border-emerald-600/70 bg-emerald-950/60 px-3 text-sm font-semibold text-emerald-200 hover:border-emerald-400 disabled:opacity-40"
      >
        <span>{label}</span> <span>{`×${n}`}</span>
      </button>
    </div>
  );
}

export function Storage({
  c,
  busy,
  kept,
  take,
  put,
  keptTitle,
  keptWhere,
  takeLabel = "Take",
  putLabel,
  emptyKept,
  messages,
  capacity,
  bagFooter,
  defaultSort = "kind",
}: {
  c: CharacterView;
  busy: boolean;
  /** What lies in the vault or chest. */
  kept: Shelf;
  take: Mover;
  put: Mover;
  /** "In the vault", "In the chest". */
  keptTitle: string;
  /** "in the vault", "in the chest": the card's status line. */
  keptWhere: string;
  takeLabel?: string;
  putLabel: string;
  emptyKept: string;
  /** The answer to the last move; shown over the list once this list has moved something. */
  messages?: ReactNode;
  /** How full the chest is, when it has a limit. */
  capacity?: { used: number; size: number };
  /** Below the bag list: "put everything", a note about worn gear. */
  bagFooter?: ReactNode;
  /** How the list is sorted when it opens. */
  defaultSort?: Sort;
}) {
  const bag: Shelf = { items: c.items, gear: c.gear.filter((g) => !g.equipped && !g.listed), elixirs: c.elixirs };
  const keptCount = kept.items.length + kept.gear.length + kept.elixirs.length;
  const bagCount = bag.items.length + bag.gear.length + bag.elixirs.length;
  const [side, setSide] = useState<Side>(keptCount > 0 ? "kept" : "bag");
  const [kind, setKind] = useState<KindChoice>("all");
  const [sort, setSort] = useState<Sort>(defaultSort);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [acted, setActed] = useState(false);
  const matches = useNameMatch();

  const shelf = side === "kept" ? kept : bag;
  const mover = side === "kept" ? take : put;
  const action = side === "kept" ? takeLabel : putLabel;
  const countLabel = side === "kept" ? keptTitle : "In the bag";
  const where = side === "kept" ? keptWhere : "in the bag";
  const wrap = (m: Mover): Mover => ({
    item: (k, n) => (setActed(true), m.item(k, n)),
    gear: (id) => (setActed(true), m.gear(id)),
    elixir: (id, n) => (setActed(true), m.elixir(id, n)),
  });
  const mv = wrap(mover);
  const all: Line[] = [
    ...shelf.gear.map((g) => gearLine(g, c.level, where, mv.gear)),
    ...shelf.items.map((i) => ({
      ...itemLine(i, c.level, c.spells, countLabel, mv.item),
      fits: side === "kept" ? fitsInBag(c.bag, i.key, i.quantity) : undefined,
    })),
    ...shelf.elixirs.map((e) => elixirLine(e, countLabel, mv.elixir)),
  ];
  const present = new Set(all.map((l) => itemKind(l.kindKey)));
  const activeKind = kind !== "all" && present.has(kind) ? kind : "all";
  const q = search.trim();
  const shown = sortLines(
    all.filter((l) => (activeKind === "all" || itemKind(l.kindKey) === activeKind) && matches(l.name, q)),
    sort,
  );
  const pieces = (s: Shelf) => s.items.reduce((a, i) => a + i.quantity, 0) + s.gear.length + s.elixirs.reduce((a, e) => a + e.quantity, 0);

  const tab = (s: Side, icon: string, label: string, count: number, total: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={side === s}
      onClick={() => {
        setSide(s);
        setOpen(null);
        setKind("all");
      }}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition ${
        side === s ? "bg-amber-900/50 text-amber-100 shadow-inner ring-1 ring-amber-500/60" : "text-zinc-400 hover:text-zinc-200"
      }`}
    >
      <span aria-hidden>{icon}</span>
      <span>{label}</span>
      <span className={`rounded-full px-1.5 text-xs ${side === s ? "bg-amber-400/20" : "bg-zinc-800 text-zinc-500"}`} title={`${count} kinds, ${total} pieces`}>
        {total}
      </span>
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      {/* The house chest and the bank vault can grow long: a ↓ key jumps to the end, then ↑ back to the top. */}
      <ScrollDown />
      <div className="flex gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-1" role="tablist">
        {tab("kept", "🗄", keptTitle, keptCount, pieces(kept))}
        {tab("bag", "🎒", "In the bag", bagCount, pieces(bag))}
      </div>
      {capacity && side === "kept" && (
        <Meter value={capacity.used} max={capacity.size} tone="amber" />
      )}

      {all.length > 0 && (
        <div className="flex gap-1.5">
          <div className="relative min-w-0 flex-1">
            <span aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
              🔍
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name"
              className="h-9 w-full rounded-lg border border-zinc-700 bg-zinc-900 pl-8 pr-7 text-sm outline-none focus:border-sky-500"
            />
            {search && (
              <button type="button" aria-label="Clear the search" onClick={() => setSearch("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1 text-lg text-zinc-500 hover:text-zinc-200">
                ×
              </button>
            )}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label="Sort"
            className="h-9 shrink-0 rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-sm text-zinc-300"
          >
            <option value="kind">By kind</option>
            <option value="level">By level</option>
            <option value="name">By name</option>
          </select>
        </div>
      )}
      <KindChips pills keys={all.map((l) => l.kindKey)} value={activeKind} onChange={setKind} />

      {acted && messages}

      {all.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">{side === "kept" ? emptyKept : "Your bag is empty."}</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">Nothing with that name.</p>
      ) : (
        <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
          {shown.map((l) => {
            const isOpen = open === l.id;
            const toggle = () => setOpen(isOpen ? null : l.id);
            return (
              <div key={l.id} className={`${isOpen ? "bg-zinc-800/30" : ""} ${l.broken ? "border-l-2 border-l-rose-500/70" : ""}`}>
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={toggle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggle();
                    }
                  }}
                  className="flex cursor-pointer items-center gap-2 px-2 py-1.5 hover:bg-zinc-800/30"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-800/80">
                    {l.icon === "elixir" ? <span aria-hidden>🧪</span> : l.icon === "vial" ? <span aria-hidden>☠</span> : <Icon name={l.icon.name} size="1.25em" className={l.icon.tint} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold leading-tight ${l.color ?? ""}`}>{l.name}</p>
                    <p className="truncate text-[11px] leading-snug text-zinc-500">{l.facts}</p>
                  </div>
                  {l.quantity > 1 && <span className="shrink-0 text-xs font-bold tabular-nums text-zinc-400">×{l.quantity}</span>}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={(e) => {
                      e.stopPropagation();
                      void l.move(l.quantity);
                    }}
                    title={l.quantity > 1 ? `${action} ×${l.quantity}` : action}
                    className="h-8 shrink-0 rounded-md border border-sky-600/70 bg-sky-950/60 px-2.5 text-xs font-semibold text-sky-200 transition hover:border-sky-400 active:scale-95 disabled:opacity-40"
                  >
                    {side === "kept" ? "⬆" : "⬇"} <span>{action}</span>
                  </button>
                  <span aria-hidden className="shrink-0 text-xs text-zinc-600">
                    {isOpen ? "▴" : "▾"}
                  </span>
                </div>
                {isOpen && (
                  <div className="flex flex-col gap-1.5 px-2.5 pb-2.5">
                    {l.quantity > 1 && <HowMany max={l.quantity} fits={l.fits} label={action} busy={busy} onDo={(n) => void l.move(n)} />}
                    {l.card(() => setOpen(null))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {side === "bag" && bagFooter}
      {all.length > 0 && <p className="text-[11px] text-zinc-600">The button on a row moves the whole stack. Tap a row for everything about the thing and to choose how many.</p>}
    </div>
  );
}
