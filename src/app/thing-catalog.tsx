"use client";

// The library's list of every thing in the game: items, every kind of gear by
// its names, and the elixirs sold in town. Filters by kind, search by name
// (in any language), and a card with everything about a thing on a tap.

import { useMemo, useState, type ReactNode } from "react";
import { ITEMS, type ItemDef } from "@/content/items";
import { GEAR, GEAR_KINDS, type GearKind } from "@/content/smithing";
import { KIND_LABEL, GEAR_KEY, itemKind, type ItemKind } from "@/content/item-kinds";
import { GEAR_ICON, itemIcon } from "@/content/icons";
import { STAT_LABEL, STONES, type Stone } from "@/content/jewels";
import { SPELLS, scrollSpell } from "@/content/spells";
import { SHOP_GOODS } from "@/content/shop";
import { itemLevel } from "@/content/loot";
import { bonusText, gemStats, wornStats } from "@/server/game/jewels";
import { Icon } from "./ui";
import { KindChips, type KindChoice } from "./kind-filter";
import { GearTypeDetails, ItemDetails, METAL_TONE } from "./item-details";
import { useNameMatch } from "./translator";

type Entry = {
  id: string;
  /** For the kind filter: an item key, or GEAR_KEY for gear. */
  filterKey: string;
  kind: ItemKind;
  name: string;
  icon: { name: string; tint: string };
  tag: ReactNode;
  sort: number;
  details: (close: () => void) => ReactNode;
};

const def = (k: string) => (ITEMS as Record<string, ItemDef>)[k];
const STONE_ORDER = Object.keys(STONES) as Stone[];
const HERB_LABEL = { life: "Life", mana: "Mana", attack: "Attack", defense: "Defense", stamina: "Stamina", poison: "Poison" } as const;

/** The short line after a name: the one number that matters most. */
function itemTag(key: string): ReactNode {
  const d = def(key);
  if (d.metal)
    return (
      <span className={METAL_TONE[d.metal.kind]}>
        <span>{d.metal.kind === "any" ? "Attack and defense" : STAT_LABEL[d.metal.kind]}</span> +{d.metal.power}
      </span>
    );
  const gem = gemStats(key);
  if (gem)
    return (
      <span className="text-violet-300">
        <span>{STAT_LABEL[gem.stat]}</span> +{gem.bonus} · <span>{`level ${gem.level}`}</span>
      </span>
    );
  const worn = wornStats(key);
  if (worn)
    return (
      <span className="text-amber-300">
        {bonusText(worn.bonus)
          .split(", ")
          .map((p, k) => (
            <span key={k}>
              {k > 0 && ", "}
              <span>{p}</span>
            </span>
          ))}{" "}
        · <span>{`level ${worn.level}`}</span>
      </span>
    );
  if (d.herb)
    return (
      <span className={d.herb.kind === "poison" ? "text-lime-400" : "text-emerald-300"}>
        <span>{HERB_LABEL[d.herb.kind]}</span> {d.herb.power}
      </span>
    );
  const spell = scrollSpell(key);
  if (spell)
    return (
      <span className="text-violet-300">
        <span>{`level ${SPELLS[spell].level}`}</span>
      </span>
    );
  if (d.wood !== undefined) return <span>{`quality ${d.wood}`}</span>;
  if (d.hide !== undefined) return <span>{`quality ${d.hide}`}</span>;
  if (d.nut !== undefined) return <span>{`oil ${d.nut}`}</span>;
  return <span>{`${d.price} gold`}</span>;
}

function itemSort(key: string) {
  const d = def(key);
  if (d.gem) return STONE_ORDER.indexOf(d.gem.stone) * 10 + d.gem.size;
  if (d.metal) return (d.metal.kind === "attack" ? 0 : d.metal.kind === "defense" ? 100 : 200) + d.metal.power;
  return itemLevel(key as keyof typeof ITEMS) * 1000 + d.price;
}

function entries(): Entry[] {
  const items: Entry[] = Object.keys(ITEMS).map((key) => ({
    id: `i:${key}`,
    filterKey: key,
    kind: itemKind(key),
    name: def(key).name,
    icon: itemIcon(key),
    tag: itemTag(key),
    sort: itemSort(key),
    details: (close) => <ItemDetails i={{ key, name: def(key).name, description: def(key).description, price: def(key).price }} onClose={close} />,
  }));
  const gear: Entry[] = GEAR_KINDS.flatMap((kind: GearKind, kn: number) =>
    GEAR[kind].names.map((n, tier) => ({
      id: `g:${kind}:${tier}`,
      filterKey: GEAR_KEY,
      kind: "gear" as const,
      name: n.name,
      icon: { name: GEAR_ICON[kind] ?? "broadsword", tint: "text-zinc-300" },
      tag: (
        <span>
          <span>{GEAR[kind].label}</span> · <span>{STAT_LABEL[GEAR[kind].stat]}</span>{" "}
          {GEAR[kind].names[tier + 1] ? `${n.from}–${GEAR[kind].names[tier + 1].from - 1}` : `${n.from}+`}
        </span>
      ),
      sort: kn * 1000 + n.from,
      details: (close: () => void) => <GearTypeDetails kind={kind} tier={tier} onClose={close} />,
    })),
  );
  const potions: Entry[] = SHOP_GOODS.flatMap((g, k) =>
    g.kind === "elixir"
      ? [
          {
            id: `p:${g.key}`,
            filterKey: "",
            kind: "potion" as const,
            name: g.name,
            icon: { name: "round-potion", tint: "text-pink-300" },
            tag: (
              <span className="text-emerald-300">
                {Object.entries(g.stats).map(([s, v], j) => (
                  <span key={s}>
                    {j > 0 && ", "}
                    <span>{HERB_LABEL[s as keyof typeof HERB_LABEL] ?? s}</span> +{v}
                  </span>
                ))}
              </span>
            ),
            sort: k,
            details: (close: () => void) => (
              <div className="mt-1.5 rounded-lg border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-sm">
                <p className="text-zinc-200">· <span>Sold at the Herbalist&apos;s Stall.</span></p>
                <p className="text-zinc-200">· <span>Brew stronger ones yourself at the Alchemist&apos;s Lab.</span></p>
                <button type="button" onClick={close} className="mt-1 text-xs text-sky-400 hover:underline">
                  Hide details
                </button>
              </div>
            ),
          },
        ]
      : [],
  );
  return [...gear, ...items, ...potions];
}

export function ThingCatalog({ only, find = "" }: { only?: ItemKind; find?: string }) {
  const all = useMemo(() => entries(), []);
  const [kind, setKind] = useState<KindChoice>(only ?? "all");
  const [search, setSearch] = useState(find);
  const [opened, setOpened] = useState<string | null>(null);
  const matches = useNameMatch();
  const pool = only ? all.filter((e) => e.kind === only) : all;
  const shown = pool.filter((e) => (kind === "all" || e.kind === kind) && matches(e.name, search));
  const groups = KIND_LABEL.map(([k, label]) => ({ k, label, list: shown.filter((e) => e.kind === k).sort((a, b) => a.sort - b.sort) })).filter(
    (g) => g.list.length > 0,
  );

  return (
    <div className="flex flex-col gap-3">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name"
        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5"
      />
      {!only && (
        <KindChips keys={all.filter((e) => e.filterKey).map((e) => e.filterKey)} extra={["potion"]} added={{ potion: all.filter((e) => e.kind === "potion").length }} value={kind} onChange={setKind} />
      )}
      <p className="text-xs text-zinc-500">Tap a name to see everything about it.</p>
      {groups.length === 0 && <p className="text-zinc-500">Nothing with that name.</p>}
      {groups.map((g) => (
        <section key={g.k} className="flex flex-col gap-1.5">
          {!only && (
            <h3 className="mt-1 flex items-baseline justify-between border-b border-zinc-800 pb-1 font-bold text-amber-400">
              <span>{g.label}</span>
              <span className="text-xs font-normal text-zinc-500">{g.list.length}</span>
            </h3>
          )}
          {g.list.map((e) => (
            <div key={e.id}>
              <button
                type="button"
                onClick={() => setOpened(opened === e.id ? null : e.id)}
                aria-expanded={opened === e.id}
                className="flex w-full items-start gap-2 text-left"
              >
                <Icon name={e.icon.name} size="1.4em" className={`mt-0.5 ${e.icon.tint}`} />
                <span className="min-w-0 flex-1">
                  <span className="decoration-dotted underline-offset-4 hover:underline">{e.name}</span>{" "}
                  <span className="text-xs text-zinc-500">{e.tag}</span>
                </span>
                <span className="text-xs text-zinc-600">{opened === e.id ? "▴" : "▾"}</span>
              </button>
              {opened === e.id && e.details(() => setOpened(null))}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
