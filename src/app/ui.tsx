// Tiny building blocks for the classic text-game look: plain lines and links.

"use client";

import { useState, type ReactNode } from "react";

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
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="text-left text-sky-400 hover:underline active:text-sky-200 disabled:text-zinc-600 disabled:no-underline"
    >
      {children}
    </button>
  );
}

/** A menu: one link per line, with comfortable spacing for thumbs. */
export function Menu({ children }: { children: ReactNode }) {
  return <nav className="flex flex-col gap-2.5">{children}</nav>;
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
