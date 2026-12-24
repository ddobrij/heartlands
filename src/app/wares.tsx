"use client";

// What the seller may put on a stall or up for auction, and how goods look in Market Row.

import type { ReactNode } from "react";
import { GEAR_ICON, itemIcon, type IconRef } from "@/content/icons";
import { ELIXIR_KEY, GEAR_KEY, VIAL_KEY } from "@/content/item-kinds";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import type { CharacterView } from "@/server/game/character-view";
import { elixirPrice } from "@/server/game/alchemy";
import { gearPawnPrice, pawnPrice } from "@/server/game/city";
import { GearDetails, ItemDetails } from "./item-details";
import { KindChips, useKindFilter } from "./kind-filter";
import { gearLine, itemFacts } from "./storage";
import { Empty, Outcome, Small, Tray } from "./workshop";

export type GearPiece = CharacterView["gear"][number];

/** Goods as the server lists them, on a stall or at the auction. */
export type Goods = { name: string; item: string | null; elixir?: "elixir" | "vial" | null; gear: GearPiece | null };

const ELIXIR_ICON: IconRef = { name: "round-potion", tint: "text-pink-300" };
const VIAL_ICON: IconRef = { name: "poison-bottle", tint: "text-lime-500" };

/** The key for the kind filter. */
export const kindOf = (l: Goods) => (l.gear ? GEAR_KEY : l.elixir === "vial" ? VIAL_KEY : l.elixir ? ELIXIR_KEY : (l.item ?? ""));

export function iconOf(l: Goods): IconRef {
  if (l.gear) return { name: GEAR_ICON[l.gear.kind] ?? "swap-bag", tint: Object.keys(l.gear.bonus).length > 0 ? "text-violet-300" : "text-zinc-300" };
  if (l.elixir) return l.elixir === "vial" ? VIAL_ICON : ELIXIR_ICON;
  return itemIcon(l.item ?? "");
}

export const gearName = (g: GearPiece) => `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade ? ` +${g.grade}` : ""}`;
export const nameOf = (l: Goods) => (l.gear ? gearName(l.gear) : l.name);

/** What the thing gives, in one line. An elixir says it in its name. */
export function factsOf(l: Goods, c: CharacterView): ReactNode {
  if (l.gear) return gearLine(l.gear, c.level, "", () => undefined).facts;
  if (l.elixir || !l.item) return null;
  return itemFacts({ key: l.item, name: l.name, quantity: 1 }, c.level, c.spells);
}

/** The full card of the thing; elixirs have none. */
export function cardOf(l: Goods, c: CharacterView, close: () => void, where = "on the market"): ReactNode {
  if (l.gear) return <GearDetails g={l.gear} heroLevel={c.level} onClose={close} where={where} />;
  const def = l.item ? (ITEMS as Record<string, ItemDef>)[l.item] : undefined;
  if (l.elixir || !l.item || !def) return null;
  return (
    <ItemDetails
      i={{ key: l.item, name: l.name, description: def.description ?? "", price: pawnPrice(l.item as ItemKey, c.skills.trading) }}
      known={c.spells}
      heroLevel={c.level}
      onClose={close}
    />
  );
}

/** A thing of yours that can be sold. */
export type Own = Goods & {
  id: string;
  quantity: number;
  /** What the pawnbroker gives for one. */
  pawn: number;
  /** How the server is told which thing it is. */
  what: { item: string } | { gearId: string } | { elixirId: string };
};

/** Everything in the bag (and, for the stall, in the first-aid kit) that can be sold: gear first, the strongest on top. */
export function ownGoods(c: CharacterView, withElixirs: boolean): Own[] {
  return [
    ...c.gear
      .filter((g) => !g.equipped && !g.listed)
      .sort((a, b) => b.power - a.power)
      .map((g) => ({ id: `g:${g.id}`, name: g.name, item: null, gear: g, quantity: 1, pawn: gearPawnPrice(g, c.skills.trading), what: { gearId: g.id } })),
    ...c.items.map((i) => ({ id: `i:${i.key}`, name: i.name, item: i.key, gear: null, quantity: i.quantity, pawn: pawnPrice(i.key as ItemKey, c.skills.trading), what: { item: i.key } })),
    ...(withElixirs
      ? c.elixirs.map((e) => ({
          id: `e:${e.id}`,
          name: e.name,
          item: null,
          elixir: e.poison > 0 ? ("vial" as const) : ("elixir" as const),
          gear: null,
          quantity: e.quantity,
          pawn: elixirPrice(e, c.skills.trading),
          what: { elixirId: e.id },
        }))
      : []),
  ];
}

/** The seller's own things on a tray, with the kinds above it. */
export function OwnTray({ goods, picked, taken, onPick, empty = "Nothing to sell.", hero }: {
  goods: Own[];
  picked: string | null;
  /** How many are taken of the picked one. */
  taken: number;
  onPick: (id: string) => void;
  empty?: string;
  /** The hero's level: with it, gear the hero cannot wear yet has its level in red. */
  hero?: number;
}) {
  const filter = useKindFilter();
  if (goods.length === 0) return <Empty>{empty}</Empty>;
  const byId = new Map(goods.map((g) => [g.id, g]));
  return (
    <>
      <KindChips pills keys={goods.map(kindOf)} value={filter.kind} onChange={filter.setKind} />
      <Tray
        things={filter.keep(goods, kindOf).map((g) => ({ key: g.id, name: nameOf(g), quantity: g.quantity }))}
        taken={picked ? { [picked]: taken } : {}}
        onTap={onPick}
        tint={(id) => (hero !== undefined && (byId.get(id)!.gear?.level ?? 0) > hero ? "text-rose-300" : "text-zinc-400")}
        iconOf={(id) => iconOf(byId.get(id)!)}
        note={(id) => {
          const piece = byId.get(id)!.gear;
          return piece ? `level ${piece.level}` : null;
        }}
      />
    </>
  );
}

/** The chosen thing over the price boxes, with its full card one tap away. */
export function OwnInHand({ own, c, about, setAbout, where, count }: {
  own: Own;
  c: CharacterView;
  about: boolean;
  setAbout: (on: boolean) => void;
  /** Where the piece lies, for its card. */
  where?: string;
  /** How many there are, in words. */
  count?: string;
}) {
  const icon = iconOf(own);
  const card = about && cardOf(own, c, () => setAbout(false), where);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Outcome icon={icon.name} tint={icon.tint} name={nameOf(own)}>
          {!own.gear && <span>{count ?? `you have ${own.quantity}`}</span>}
        </Outcome>
        {!own.elixir && <Small onClick={() => setAbout(!about)}>What is it?</Small>}
      </div>
      {card}
    </>
  );
}
