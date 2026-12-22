// Tiny building blocks for the classic text-game look: plain lines and links.

"use client";

import { Children, createContext, isValidElement, useContext, useState, type ReactNode } from "react";
import { CityIcon } from "./city-icon";

/** Takes you straight back to the main game screen; null on the main screen itself. */
export const GoHome = createContext<(() => void) | null>(null);

type Mark = "»" | "«" | "⌂";

/**
 * "» Hero" → the mark, the picture before it (if any) and the words. The mark is drawn by
 * links.css in each theme's own shape; the words keep it in data-mark for the translator,
 * whose dictionary knows the whole text "» Hero".
 */
function readLink(children: ReactNode): { mark: Mark | null; icon: ReactNode; words: ReactNode[] } {
  const kids = Children.toArray(children);
  const icon = isValidElement(kids[0]) && (kids[0].type === Icon || kids[0].type === CityIcon) ? kids.shift() : null;
  const first = kids[0];
  const m = typeof first === "string" ? /^\s*([»«⌂])\s*/.exec(first) : null;
  if (!m) return { mark: null, icon, words: kids };
  const rest = (first as string).slice(m[0].length);
  return { mark: m[1] as Mark, icon, words: rest ? [rest, ...kids.slice(1)] : kids.slice(1) };
}

/** A clan tag before a hero's name, e.g. [DRG]. Never translated. */
export function ClanTag({ tag }: { tag?: string | null }) {
  if (!tag) return null;
  return (
    <span data-notr className="text-emerald-400">
      [{tag}]{" "}
    </span>
  );
}

/** A text link that does something (a button that looks like a link). */
export function Act({
  onClick,
  disabled,
  children,
  label,
  home = true,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  label?: string;
  /** false: no "⌂ To the game" beside this back link (another one below already has it). */
  home?: boolean;
}) {
  const goHome = useContext(GoHome);
  const { mark, icon, words } = readLink(children);
  const back = mark === "«";
  const kind = back ? "act-back" : mark === "⌂" ? "act-home" : mark || icon ? "" : "act-plain";
  const link = (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className={`act ${kind}`}>
      {icon ? (
        <span aria-hidden className="act-icon">
          {icon}
        </span>
      ) : (
        mark && <span aria-hidden className="act-mark" />
      )}
      <span className="act-label" data-mark={mark ?? undefined}>
        {words}
      </span>
    </button>
  );
  // Every "« Back" link gets a "⌂ To the game" link beside it, so no one has to step back screen by screen.
  if (!goHome || !home || !back) return link;
  return (
    <span className="flex flex-wrap items-center gap-2">
      {link}
      <button type="button" onClick={goHome} className="act act-back act-home">
        <span aria-hidden className="act-mark" />
        <span className="act-label" data-mark="⌂">
          To the game
        </span>
      </button>
    </span>
  );
}

/** One word in a row of tabs; the chosen one is underlined in the theme's accent (links.css). */
export function Tab({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="act act-tab">
      {children}
    </button>
  );
}

/** A menu: one link per line, with comfortable spacing for thumbs. */
export function Menu({ children }: { children: ReactNode }) {
  return <nav className="act-menu flex flex-col gap-2.5">{children}</nav>;
}

export function Divider() {
  return <hr className="border-zinc-800" />;
}

/** "Label: value" on one line. */
export function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p>
      <span className="text-zinc-500">{label}: </span>
      {children}
    </p>
  );
}

/** A real, highlighted button for the main actions (attack, directions). */
export function Btn({
  onClick,
  disabled,
  children,
  label,
  tone = "normal",
  className = "",
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  label?: string;
  tone?: "normal" | "danger" | "gold" | "go";
  className?: string;
}) {
  const colors =
    tone === "danger"
      ? "border-rose-500 bg-rose-950 text-rose-200 active:bg-rose-800"
      : tone === "gold"
        ? "border-amber-500 bg-amber-950 text-amber-200 active:bg-amber-800"
        : tone === "go"
          ? "border-emerald-500 bg-emerald-950 text-emerald-200 active:bg-emerald-800"
        : "border-sky-600 bg-sky-950 text-sky-200 active:bg-sky-800";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`rounded border px-3 py-2 font-bold ${colors} disabled:border-zinc-800 disabled:bg-zinc-900 disabled:text-zinc-700 ${className}`}
    >
      {children}
    </button>
  );
}

const SMILEYS = ["🙂", "😀", "😂", "😉", "😎", "🤔", "😢", "😡", "👍", "👎", "🙏", "👋", "❤️", "🔥", "⚔️", "🛡️", "🐉", "💰", "🍺", "🎉"];

/** A row of smileys; tap one to add it to the text. Hidden until opened. */
export function Smileys({ onPick }: { onPick: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="text-sm text-sky-400 hover:underline" onClick={() => setOpen((v) => !v)}>
        {open ? "▾ Smileys" : "▸ Smileys"}
      </button>
      {open && (
        <div className="mt-1 flex flex-wrap gap-1">
          {SMILEYS.map((e) => (
            <button key={e} type="button" onClick={() => onPick(e)} className="rounded px-1 text-xl hover:bg-zinc-800" aria-label={`add ${e}`}>
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A small picture from public/icons (game-icons.net), drawn in the current text colour.
 * Pass a Tailwind text colour in className to tint it.
 */
export function Icon({ name, className = "", size = "1.15em" }: { name: string; className?: string; size?: string }) {
  const url = `url(/icons/${name}.svg)`;
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current align-[-0.2em] ${className}`}
      style={{ width: size, height: size, WebkitMaskImage: url, maskImage: url, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskPosition: "center", maskPosition: "center" }}
    />
  );
}

/**
 * Pick amounts from a long list without a long screen: one dropdown, − / + for the picked line,
 * and the chosen things as chips below (tap a chip to drop it).
 */
export function AmountPicker({
  options,
  chosen,
  onChange,
  empty,
}: {
  options: { key: string; label: string; max: number; className?: string }[];
  chosen: Record<string, number>;
  onChange: (key: string, n: number) => void;
  empty?: string;
}) {
  const [key, setKey] = useState("");
  /** What is being typed in the amount box (null when not typing): lets the box be empty for a moment. */
  const [draft, setDraft] = useState<string | null>(null);
  if (options.length === 0) return empty ? <p className="text-zinc-500">{empty}</p> : null;
  const cur = options.find((o) => o.key === key) ?? options[0];
  const n = chosen[cur.key] ?? 0;
  const picked = options.filter((o) => (chosen[o.key] ?? 0) > 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <select
          value={cur.key}
          onChange={(e) => setKey(e.target.value)}
          className={`min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-2 ${cur.className ?? ""}`}
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
        <Btn onClick={() => onChange(cur.key, Math.max(0, n - 1))} disabled={n === 0} className="px-3 py-1">
          −
        </Btn>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Amount"
          value={draft ?? String(n)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
            if (digits === "") return setDraft("");
            const v = Math.min(cur.max, Number(digits));
            setDraft(String(v));
            onChange(cur.key, v);
          }}
          onBlur={() => setDraft(null)}
          className="w-12 rounded border border-zinc-700 bg-zinc-900 px-1 py-1 text-center"
        />
        <Btn onClick={() => onChange(cur.key, Math.min(cur.max, n + 1))} disabled={n >= cur.max} className="px-3 py-1">
          +
        </Btn>
      </div>
      {picked.length > 0 && (
        <p className="flex flex-wrap gap-1.5 text-sm">
          {picked.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => onChange(o.key, 0)}
              className="rounded border border-zinc-700 px-1.5 text-zinc-300 hover:border-red-500"
              title="Remove"
            >
              {`${o.label.split(" (")[0]} ×${chosen[o.key]} ✕`}
            </button>
          ))}
        </p>
      )}
    </div>
  );
}

/** Choose one piece of gear from a dropdown instead of a long list of links. */
export function GearChooser({
  pieces,
  label,
  onPick,
}: {
  pieces: { id: string; text: string }[];
  label: string;
  onPick: (id: string) => void;
}) {
  const [id, setId] = useState("");
  if (pieces.length === 0) return null;
  const cur = pieces.find((p) => p.id === id) ?? pieces[0];
  return (
    <div className="flex items-center gap-2">
      <select value={cur.id} onChange={(e) => setId(e.target.value)} className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-2">
        {pieces.map((p) => (
          <option key={p.id} value={p.id}>
            {p.text}
          </option>
        ))}
      </select>
      <Btn onClick={() => onPick(cur.id)} className="px-3 py-1">
        {label}
      </Btn>
    </div>
  );
}

/** A framed block with an icon and a title: one topic of a screen (the chest, the keys, the vault…). */
export function Section({
  icon,
  title,
  note,
  tone = "normal",
  children,
}: {
  icon: string;
  title: string;
  note?: ReactNode;
  tone?: "normal" | "gold" | "danger";
  children?: ReactNode;
}) {
  const frame =
    tone === "gold"
      ? "border-amber-600/60 bg-gradient-to-b from-amber-950/50 to-zinc-950/40"
      : tone === "danger"
        ? "border-rose-900/70 bg-rose-950/20"
        : "border-zinc-700/80 bg-zinc-900/50";
  return (
    <section className={`flex flex-col gap-2.5 rounded-lg border p-3 ${frame}`}>
      <h3 className="flex items-center gap-2 font-bold text-zinc-100">
        <span aria-hidden className="text-lg leading-none">
          {icon}
        </span>
        <span>{title}</span>
      </h3>
      {note && <div className="text-xs text-zinc-500">{note}</div>}
      {children}
    </section>
  );
}

/** How full something is, as a thin bar with "12 / 500" beside it. */
export function Meter({ value, max, tone = "sky" }: { value: number; max: number; tone?: "sky" | "amber" | "emerald" }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const color = pct >= 95 ? "bg-rose-500" : tone === "amber" ? "bg-amber-400" : tone === "emerald" ? "bg-emerald-500" : "bg-sky-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800" aria-hidden>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, value > 0 ? 2 : 0)}%` }} />
      </div>
      <span className="text-sm text-zinc-300 tabular-nums">
        {value.toLocaleString("en")} / {max.toLocaleString("en")}
      </span>
    </div>
  );
}

/** A text box that fills its row (names, prices, amounts). */
export function Input({
  value,
  onChange,
  placeholder,
  numeric,
  max = 30,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  numeric?: boolean;
  /** Longest text (or most digits for numbers). */
  max?: number;
}) {
  return (
    <input
      inputMode={numeric ? "numeric" : "text"}
      className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500 focus:outline-none"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(numeric ? e.target.value.replace(/\D/g, "").slice(0, max) : e.target.value.slice(0, max))}
    />
  );
}

/** Under every "improve your gear" chooser: worn pieces are left out of it. */
export function WornHint() {
  return <p className="text-xs text-zinc-500">Worn gear is not listed: take it off to improve it.</p>;
}
