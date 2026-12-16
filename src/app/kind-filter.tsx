"use client";

// Filter buttons over a list of things: All · Herbs · Ore · Gems · Runes … Only kinds that are in the list are shown.

import { useState } from "react";
import { KIND_LABEL, itemKind, type ItemKind } from "@/content/item-kinds";

export type KindChoice = "all" | ItemKind;

export function KindChips({
  keys,
  value,
  onChange,
  extra = [],
  added = {},
  pills = false,
}: {
  keys: string[];
  value: KindChoice;
  onChange: (k: KindChoice) => void;
  extra?: ItemKind[];
  /** Things without an item key (elixirs), counted by kind. */
  added?: Partial<Record<ItemKind, number>>;
  /** Rounded buttons in one row that scrolls sideways (the Inventory page). */
  pills?: boolean;
}) {
  const present = new Set([...keys.map(itemKind), ...extra]);
  const kinds = KIND_LABEL.filter(([k]) => present.has(k));
  if (kinds.length === 0) return null;
  const more = (k: KindChoice) => (k === "all" ? Object.values(added).reduce((a, n) => a + (n ?? 0), 0) : (added[k] ?? 0));
  const count = (k: KindChoice) => (k === "all" ? keys.length : keys.filter((key) => itemKind(key) === k).length) + more(k);
  const choices: [KindChoice, string][] = [["all", "All"], ...kinds];
  const isOn = (k: KindChoice) => k === value || (value !== "all" && !present.has(value) && k === "all");
  if (pills)
    return (
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 text-sm [scrollbar-width:none]" role="tablist">
        {choices.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={isOn(k)}
            onClick={() => onChange(k)}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 transition-colors ${
              isOn(k) ? "border-amber-400 bg-amber-900/40 font-bold text-amber-200" : "border-zinc-700 bg-zinc-900/50 text-zinc-300 hover:border-zinc-500"
            }`}
          >
            <span>{label}</span>
            <span className={`rounded-full px-1.5 text-xs ${isOn(k) ? "bg-amber-400/20 text-amber-200" : "bg-zinc-800 text-zinc-500"}`}>{count(k)}</span>
          </button>
        ))}
      </div>
    );
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {choices.map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          className={k === value || (value !== "all" && !present.has(value) && k === "all") ? "font-bold text-amber-300 underline" : "text-sky-400 hover:underline"}
        >
          {label} <span className="text-zinc-500">{count(k)}</span>
        </button>
      ))}
    </div>
  );
}

/** The chosen kind and a filter for a list of things with keys. A kind that is no longer in the list falls back to all. */
export function useKindFilter() {
  const [kind, setKind] = useState<KindChoice>("all");
  const keep = <T,>(list: T[], keyOf: (t: T) => string) => {
    if (kind === "all" || !list.some((t) => itemKind(keyOf(t)) === kind)) return list;
    return list.filter((t) => itemKind(keyOf(t)) === kind);
  };
  return { kind, setKind, keep };
}
