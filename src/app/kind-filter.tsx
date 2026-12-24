"use client";

// Filter buttons over a list of things: All · Herbs · Ore · Gems · Runes … Only kinds that are in the list are shown.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { KIND_LABEL, itemKind, type ItemKind } from "@/content/item-kinds";
import { Tab } from "./ui";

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
      <PillRow>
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
      </PillRow>
    );
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {choices.map(([k, label]) => (
        <Tab key={k} on={k === value || (value !== "all" && !present.has(value) && k === "all")} onClick={() => onChange(k)}>
          {label} <span className="text-zinc-500">{count(k)}</span>
        </Tab>
      ))}
    </div>
  );
}

/** One row of pills that scrolls sideways: with a finger on a phone, with the ‹ › keys at its ends for a mouse. */
function PillRow({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const check = () => {
    const el = row.current;
    if (!el) return;
    const next = { left: el.scrollLeft > 4, right: el.scrollWidth - el.clientWidth - el.scrollLeft > 4 };
    setMore((was) => (was.left === next.left && was.right === next.right ? was : next));
  };
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const observer = new ResizeObserver(check);
    observer.observe(el);
    // The pills themselves change width with their counts and with the translation.
    for (const pill of el.children) observer.observe(pill);
    return () => observer.disconnect();
  }, [children]);

  const arrow = (to: "left" | "right") => {
    const label = to === "left" ? "Show the previous kinds" : "Show more kinds";
    return (
      <div
        className={`pointer-events-none absolute inset-y-0 hidden items-center pb-1 [@media(hover:hover)_and_(pointer:fine)]:flex ${
          to === "left" ? "-left-1" : "-right-1"
        }`}
      >
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={() => row.current?.scrollBy({ left: (to === "left" ? -0.7 : 0.7) * row.current.clientWidth, behavior: "smooth" })}
          className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-amber-500/70 bg-zinc-900 text-lg font-bold leading-none text-amber-200 hover:border-amber-300 hover:bg-amber-900/60"
        >
          {to === "left" ? "‹" : "›"}
        </button>
      </div>
    );
  };
  // The pills fade out under the keys. A mask, not a colour: so it looks right on every theme's background.
  const fade = !more.left && !more.right
    ? ""
    : more.left && more.right
      ? "[@media(hover:hover)_and_(pointer:fine)]:[mask-image:linear-gradient(to_right,transparent_32px,black_64px,black_calc(100%-64px),transparent_calc(100%-32px))]"
      : more.left
        ? "[@media(hover:hover)_and_(pointer:fine)]:[mask-image:linear-gradient(to_right,transparent_32px,black_64px)]"
        : "[@media(hover:hover)_and_(pointer:fine)]:[mask-image:linear-gradient(to_left,transparent_32px,black_64px)]";
  return (
    <div className="relative">
      <div ref={row} onScroll={check} className={`-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 text-sm [scrollbar-width:none] ${fade}`} role="tablist">
        {children}
      </div>
      {more.left && arrow("left")}
      {more.right && arrow("right")}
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
