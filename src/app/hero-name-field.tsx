"use client";

// A hero's name box with hints: from the first letter it lists heroes whose name starts so,
// and every next letter narrows the list. Tap a hint (or pick it with ↑ ↓ and Enter) to fill the box.

import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "./lib/api";

type Hint = { name: string; level: number; online: boolean };

export function HeroNameField({
  value,
  onChange,
  placeholder = "Hero's name",
  max = 24,
  className = "",
  onEnter,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  className?: string;
  /** Enter with no hint chosen, e.g. to send at once. */
  onEnter?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const [asked, setAsked] = useState(value.trim());
  const listId = useId();

  // Ask the server a moment after typing stops, not on every key.
  useEffect(() => {
    const t = setTimeout(() => setAsked(value.trim()), 150);
    return () => clearTimeout(t);
  }, [value]);

  const q = useQuery({
    queryKey: ["hero-names", asked.toLowerCase()],
    queryFn: () => getJson<{ heroes: Hint[] }>(`/api/heroes?q=${encodeURIComponent(asked)}`),
    enabled: focused && asked.length > 0,
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  });
  // Keep only names that still fit what is typed now (the answer may be for a shorter prefix), so the list narrows at once.
  const typed = value.trim().toLowerCase();
  const hints = (q.data?.heroes ?? []).filter((h) => h.name.toLowerCase().startsWith(typed));
  const exact = hints.length === 1 && hints[0].name === value.trim();
  const open = focused && value.trim().length > 0 && hints.length > 0 && !exact;

  function pick(h: Hint) {
    onChange(h.name);
    setActive(-1);
    setFocused(false);
  }

  return (
    <div className={`relative ${className}`}>
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={max}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(-1);
          setFocused(true);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && open) {
            e.preventDefault();
            setActive((a) => Math.min(hints.length - 1, a + 1));
          } else if (e.key === "ArrowUp" && open) {
            e.preventDefault();
            setActive((a) => Math.max(-1, a - 1));
          } else if (e.key === "Enter") {
            if (open && active >= 0) {
              e.preventDefault();
              pick(hints[active]);
            } else if (onEnter) {
              e.preventDefault();
              onEnter();
            }
          } else if (e.key === "Escape") {
            setFocused(false);
          }
        }}
        className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
      />
      {open && (
        <ul id={listId} role="listbox" className="absolute left-0 top-full z-30 mt-1 w-max min-w-full max-w-[min(20rem,calc(100vw-2rem))] max-h-72 overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 py-1 shadow-xl">
          {hints.map((h, n) => (
            <li
              key={h.name}
              role="option"
              aria-selected={n === active}
              // mousedown, not click: the box must not lose focus (and close the list) before the pick.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(h);
              }}
              onMouseEnter={() => setActive(n)}
              className={`flex cursor-pointer items-center gap-2 px-3 py-2 ${n === active ? "bg-sky-900/50" : ""}`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${h.online ? "bg-emerald-400" : "bg-zinc-600"}`} aria-hidden />
              <span className="min-w-0 flex-1 truncate" data-notr>
                <span className="font-semibold text-zinc-100">{h.name.slice(0, value.trim().length)}</span>
                <span className="text-zinc-400">{h.name.slice(value.trim().length)}</span>
              </span>
              <span className="shrink-0 text-xs text-zinc-500" data-notr>
                [{h.level}]
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
