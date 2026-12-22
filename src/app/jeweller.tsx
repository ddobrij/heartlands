"use client";

// The Jeweller's workshop: a table where stones are laid out and joined (gems and rare recipes),
// rings and amulets melted or taken apart, runes carved, and a gem or a signature put into gear.
// Everywhere the same way: tap a thing, choose how many with − / + or by typing, press the button.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { itemIcon } from "@/content/icons";
import { itemKind } from "@/content/item-kinds";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { JEWELS, RECIPES, STAT_LABEL, recipeId, type Recipe } from "@/content/jewels";
import { LETTERS, RUNES, SIGNATURES, runeKey, type Letter } from "@/content/runes";
import {
  ENHANCED_TEXT,
  ONE_OF_A_KIND,
  TABLE_WORK,
  bonusText,
  breakdownOf,
  canSet,
  combineChance,
  gemOf,
  isEnhanced,
  madeFrom,
  mayBecome,
  setChance,
  setStats,
  triesFrom,
  wearOf,
  wornStats,
} from "@/server/game/jewels";
import { canSign, carveChance, runesFor, sigFor, signChance, signatureBonus } from "@/server/game/runes";
import { buildingName, cityOf } from "@/server/game/world";
import type { Props } from "./city";
import { ChanceBar } from "./forge";
import { GearChooser, Icon, WornHint } from "./ui";

type Tab = "gems" | "artifacts" | "recipes" | "runes" | "enhance";
type Laid = Record<string, number>;

const TABS: [Tab, string, string][] = [
  ["gems", "cut-diamond", "Gems"],
  ["recipes", "scroll-unfurled", "Recipes"],
  ["artifacts", "ring", "Artifacts"],
  ["runes", "rune-stone", "Runes"],
  ["enhance", "sparkles", "Enhance gear"],
];

/** Runs a jeweller action; its answer shows right under the button that was pressed. */
type Run = (at: string, body: Record<string, unknown>) => Promise<boolean>;
type Room = Pick<Props, "c" | "busy"> & { run: Run; here: (at: string) => ReactNode };

const nameOf = (key: string) => (ITEMS[key as ItemKey] as ItemDef | undefined)?.name ?? key;
/** Things that have some use at the table. */
const USEFUL = new Set(TABLE_WORK.flatMap((r) => Object.keys(r.parts)));

export function Jeweller({ c, busy, act, messages }: Props) {
  const [tab, setTab] = useState<Tab>("gems");
  const [at, setAt] = useState<string | null>(null);
  /** What lies on the table; it stays there while you look at the other tabs. */
  const [laid, setLaid] = useState<Laid>({});
  const run: Run = (where, body) => {
    setAt(where);
    return act("/api/jeweller", body);
  };
  // While a new try is on its way the last answer is hidden: it was about something else.
  const here = (where: string) =>
    at === where && !busy ? (
      <div role="status" className="flex flex-col gap-1 border-l-2 border-amber-600/60 pl-2 text-sm">
        {messages}
      </div>
    ) : null;
  const go = (next: Tab) => {
    setTab(next);
    setAt(null);
  };
  const room: Room = { c, busy, run, here };

  return (
    <div className="flex flex-col gap-4">
      {/* The workshop: lamplight falling on dark velvet, a gold thread along the edge. */}
      <header
        className="relative overflow-hidden rounded-xl border border-violet-800/60 bg-violet-950/40"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 75% 120% at 82% -25%, color-mix(in oklab, var(--color-amber-400) 24%, transparent), transparent 70%)",
        }}
      >
        <div aria-hidden className="h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />
        <div className="flex flex-col gap-2 p-3.5">
          <h2 className="text-lg font-bold text-amber-200">{buildingName("jeweller", cityOf(c))}</h2>
          <p className="text-sm text-zinc-300 italic">One lamp burns over the velvet. Gold dust on the scales, a loupe on a cord, and not a word while the hand is at work.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-violet-800/50 pt-2 text-sm">
            <Skill label="Jewelcraft" value={c.skills.jewelcraft} />
            <Skill label="Enchanting" value={c.skills.enchanting} />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-5 border-b border-violet-900/70" role="tablist">
        {TABS.map(([key, icon, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => go(key)}
            className={`-mb-px flex min-w-0 flex-col items-center gap-1 border-b-2 px-0.5 pt-1.5 pb-2 text-center text-[11px] leading-tight transition-colors ${
              tab === key ? "border-amber-400 font-bold text-amber-200" : "border-transparent text-zinc-400 hover:text-violet-200"
            }`}
          >
            <Icon name={icon} size="1.5rem" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === "gems" && <Table {...room} laid={laid} setLaid={setLaid} />}
      {tab === "recipes" && (
        <Recipes
          {...room}
          onLay={(r) => {
            setLaid({ ...r.parts });
            go("gems");
          }}
        />
      )}
      {tab === "artifacts" && <Artifacts {...room} />}
      {tab === "runes" && <Runes {...room} />}
      {tab === "enhance" && <Enhance {...room} />}
    </div>
  );
}

function Skill({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-zinc-400">{label}</span>
      <span className="font-bold text-amber-200 tabular-nums">{value}</span>
    </span>
  );
}

function Heading({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h3 className="flex items-center gap-2 font-bold text-violet-200">
        <span>{title}</span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-amber-600/60 to-transparent" />
      </h3>
      {note && <p className="text-xs text-zinc-400">{note}</p>}
    </div>
  );
}

/** A thing's picture; the bigger the gem, the bigger it is drawn. */
function Pic({ k, base = 1.5 }: { k: string; base?: number }) {
  const { name, tint } = itemIcon(k);
  const size = gemOf(k)?.size;
  return <Icon name={name} className={tint} size={`${size === undefined ? base : base * (0.75 + size * 0.17)}rem`} />;
}

/** The velvet tray: everything you may take, three in a row. A gold number shows how many are taken. */
function Tray({ things, taken, onTap, note }: { things: { key: string; name: string; quantity: number }[]; taken: Laid; onTap: (key: string) => void; note?: (key: string) => string }) {
  return (
    <div className="max-h-66 overflow-y-auto rounded-xl border border-violet-900/60 bg-violet-950/25 p-2">
      <div className="grid grid-cols-3 gap-2">
        {things.map((t) => {
          const n = taken[t.key] ?? 0;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={n > 0}
              onClick={() => onTap(t.key)}
              className={`relative flex min-w-0 flex-col items-center gap-1 rounded-lg border px-1 pt-2.5 pb-1.5 text-center transition active:scale-[0.97] ${
                n > 0 ? "border-amber-400 bg-amber-950/50" : "border-violet-900/60 bg-zinc-950/40 hover:border-violet-500"
              }`}
            >
              <span className="flex h-9 items-center">
                <Pic k={t.key} base={1.7} />
              </span>
              <span className="flex min-h-7 items-center text-xs leading-tight font-bold text-zinc-100">{t.name}</span>
              {note && <span className="text-[11px] leading-tight text-zinc-400">{note(t.key)}</span>}
              <span className="text-xs text-zinc-400 tabular-nums">×{t.quantity}</span>
              {n > 0 && (
                <span className="absolute top-1 right-1 min-w-5 rounded-full bg-amber-400 px-1 text-center text-xs font-bold tabular-nums" style={{ color: "#1c1200" }}>
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** − [how many] + and Max: tap or type the number. */
function Stepper({ value, min = 0, max, onChange }: { value: number; min?: number; max: number; onChange: (n: number) => void }) {
  /** What is being typed (null when not typing): lets the box be empty for a moment. */
  const [draft, setDraft] = useState<string | null>(null);
  const round =
    "size-10 shrink-0 rounded-full border border-violet-600 bg-violet-950/70 text-lg font-bold text-violet-100 active:scale-95 disabled:opacity-30";
  const set = (n: number) => {
    setDraft(null);
    onChange(Math.max(min, Math.min(max, n)));
  };
  return (
    <span className="flex items-center gap-1.5">
      <button type="button" aria-label="Less" className={round} disabled={value <= min} onClick={() => set(value - 1)}>
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Amount"
        value={draft ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
          if (digits === "") return setDraft("");
          const n = Math.max(min, Math.min(max, Number(digits)));
          setDraft(String(n));
          onChange(n);
        }}
        onBlur={() => setDraft(null)}
        className="h-10 w-13 rounded-lg border border-violet-800 bg-zinc-950 px-1 text-center text-base font-bold text-zinc-100 tabular-nums focus:border-amber-400 focus:outline-none"
      />
      <button type="button" aria-label="More" className={round} disabled={value >= max} onClick={() => set(value + 1)}>
        +
      </button>
      <button type="button" className="h-10 px-1.5 text-sm text-violet-300 disabled:opacity-30" disabled={value >= max} onClick={() => set(max)}>
        Max
      </button>
    </span>
  );
}

/** The one main button of a panel. */
function Do({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-12 w-full rounded-lg border border-amber-500 bg-amber-950 px-3 py-2 text-base font-bold text-amber-200 transition active:scale-[0.99] disabled:border-zinc-700 disabled:bg-zinc-900 disabled:text-zinc-500"
    >
      {children}
    </button>
  );
}

/** A smaller button at the end of a line. */
function Small({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-10 shrink-0 rounded-lg border border-violet-600 bg-violet-950/70 px-3 text-sm font-bold text-violet-100 hover:border-violet-400 active:scale-95 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** The work in hand, under the tray. Once something is taken (`awake`), the screen slides down to show it. */
function Bench({ awake, children }: { awake: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!awake) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [awake]);
  return (
    <div ref={box} className="flex scroll-mb-4 flex-col gap-3 rounded-xl border border-amber-700/50 bg-gradient-to-b from-violet-950/50 to-zinc-950/40 p-3">
      {children}
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl border border-dashed border-violet-900 px-3 py-5 text-center text-sm text-zinc-400">{children}</p>
);

/** "Life +40" · level 18 */
function Gives({ k }: { k: string }) {
  const s = wornStats(k);
  if (!s) return null;
  return (
    <span className="text-sm text-zinc-300">
      <span>{bonusText(s.bonus)}</span>
      <span className="text-zinc-500"> · </span>
      <span className="text-zinc-400">{`level ${s.level}`}</span>
    </span>
  );
}

/** "Tiny Ruby 3/5", green once there is enough. */
function Parts({ r, have }: { r: Recipe; have: (k: string) => number }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
      {Object.entries(r.parts).map(([k, n]) => (
        <span key={k} className={have(k) >= n ? "text-emerald-400" : "text-zinc-400"}>
          <span>{nameOf(k)}</span>{" "}
          <span className="tabular-nums">
            {have(k)}/{n}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Stones, shards and other parts laid out together: what they make shows at once. */
function Table({ c, busy, run, here, laid: picked, setLaid }: Room & { laid: Laid; setLaid: (laid: Laid) => void }) {
  const [want, setWant] = useState<string | null>(null);
  const bag = Object.fromEntries(c.items.map((i) => [i.key, i.quantity]));
  const have = (k: string) => bag[k] ?? 0;
  // Gems and shards come first, then hides, hearts and the rest that rare recipes ask for.
  const things = c.items.filter((i) => USEFUL.has(i.key)).sort((a, b) => Number(itemKind(b.key) === "gem") - Number(itemKind(a.key) === "gem"));
  const idle = c.items.filter((i) => itemKind(i.key) === "gem" && !USEFUL.has(i.key));
  // Only what is still in the bag: stones used up by the last try leave the table.
  const laid = Object.fromEntries(Object.entries(picked).flatMap(([k, n]) => (Math.min(n, have(k)) > 0 ? [[k, Math.min(n, have(k))]] : [])));
  const kinds = Object.keys(laid);
  const made = madeFrom(laid);
  const work = made.find((r) => recipeId(r) === want) ?? made[0] ?? null;
  const tries = work ? Math.min(JEWELS.maxTries, triesFrom(work, laid)) : 0;
  const chance = combineChance(c.skills.jewelcraft);
  const ideas = work ? [] : mayBecome(laid).sort((a, b) => Number(triesFrom(b, bag) > 0) - Number(triesFrom(a, bag) > 0));
  const put = (k: string, n: number) => setLaid({ ...laid, [k]: Math.max(0, Math.min(have(k), n)) });
  const spare = work ? kinds.reduce((sum, k) => sum + laid[k] - work.parts[k] * tries, 0) : 0;

  return (
    <section className="flex flex-col gap-3">
      <Heading title="Combine gems" note={`Tap a stone to lay it on the table. ${JEWELS.gemsToCombine} of one size make 1 of the next; rare recipes join different things.`} />
      {things.length === 0 ? (
        <Empty>No gems. Cut them in Glimmerdeep, fish pearls in the Brightwater.</Empty>
      ) : (
        <Tray things={things} taken={laid} onTap={(k) => put(k, (laid[k] ?? 0) + 1)} />
      )}
      {idle.length > 0 && (
        <p className="text-xs text-zinc-500">
          <span>Nothing to join these with:</span>{" "}
          {idle.map((i, n) => (
            <span key={i.key}>
              {n > 0 && ", "}
              <span className="text-zinc-400">{i.name}</span> ×{i.quantity}
            </span>
          ))}
        </p>
      )}

      {things.length > 0 && (
        <Bench awake={kinds.length > 0}>
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-zinc-100">On the table</p>
            {kinds.length > 0 && (
              <button type="button" className="min-h-8 px-1 text-sm text-violet-300 hover:underline" onClick={() => setLaid({})}>
                Clear the table
              </button>
            )}
          </div>
          {kinds.length === 0 && <p className="text-sm text-zinc-400">Empty for now. Tap a stone above.</p>}
          {kinds.map((k) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <span className="flex w-8 shrink-0 justify-center">
                  <Pic k={k} base={1.4} />
                </span>
                <span className="leading-tight text-zinc-100">{nameOf(k)}</span>
              </span>
              <span className="ml-auto">
                <Stepper value={laid[k]} max={have(k)} onChange={(n) => put(k, n)} />
              </span>
            </div>
          ))}

          {ideas.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-violet-900/70 pt-3">
              <p className="text-sm text-zinc-300">What it can become:</p>
              {ideas.map((r) => {
                const ready = triesFrom(r, bag) > 0;
                return (
                  <div key={recipeId(r)} className="flex items-center gap-2">
                    <span className={`flex w-8 shrink-0 justify-center ${ready ? "" : "opacity-50"}`}>
                      <Pic k={r.make} base={1.4} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-bold text-zinc-100">{nameOf(r.make)}</span>
                      <Parts r={r} have={have} />
                    </span>
                    {ready && <Small onClick={() => setLaid({ ...r.parts })}>Lay out</Small>}
                  </div>
                );
              })}
            </div>
          )}
          {kinds.length > 0 && !work && ideas.length === 0 && <p className="text-sm text-rose-300">These do not join together. Take something off the table.</p>}

          {work && (
            <div className="flex flex-col gap-2.5 border-t border-violet-900/70 pt-3">
              {made.length > 1 && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-sm text-zinc-300">These parts make two things. Which one?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {made.map((r) => (
                      <button
                        key={recipeId(r)}
                        type="button"
                        aria-pressed={r === work}
                        onClick={() => setWant(recipeId(r))}
                        className={`min-h-10 rounded-lg border px-2 py-1 text-sm ${r === work ? "border-amber-400 bg-amber-950/50 font-bold text-amber-200" : "border-violet-800 text-zinc-300"}`}
                      >
                        {nameOf(r.make)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="flex w-12 shrink-0 justify-center">
                  <Pic k={work.make} base={2.1} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold text-amber-200">
                    <span>{nameOf(work.make)}</span>
                    {tries > 1 && <span className="text-zinc-300"> {`up to ${tries}`}</span>}
                  </span>
                  <Gives k={work.make} />
                </span>
              </div>
              <div>
                <p className="text-sm text-zinc-300">{tries > 1 ? `Tries: ${tries}. Chance of each: ${chance}%` : `Success chance: ${chance}%`}</p>
                <ChanceBar pct={chance} />
              </div>
              <p className="text-xs text-zinc-400">
                <span>If a try fails, one part breaks and the rest stay with you.</span>
                {spare > 0 && <span> {`Left over: ${spare}.`}</span>}
              </p>
              <Do disabled={busy} onClick={() => run("table", { action: "recipe", make: recipeId(work), times: tries })}>
                Combine
              </Do>
            </div>
          )}
          {here("table")}
        </Bench>
      )}
    </section>
  );
}

function Recipes({ c, onLay }: Room & { onLay: (r: Recipe) => void }) {
  const bag = Object.fromEntries(c.items.map((i) => [i.key, i.quantity]));
  const have = (k: string) => bag[k] ?? 0;
  /** How much of the recipe is in the bag, from 0 to 1. */
  const share = (r: Recipe) => {
    const parts = Object.entries(r.parts);
    return parts.reduce((sum, [k, n]) => sum + Math.min(1, have(k) / n), 0) / parts.length;
  };
  const list = [...RECIPES].sort((a, b) => share(b) - share(a));
  return (
    <section className="flex flex-col gap-3">
      <Heading title="Rare recipes" note="Exact parts, any Jewelcraft. Those you are closest to come first." />
      {list.map((r) => {
        const ready = share(r) === 1;
        return (
          <div key={recipeId(r)} className={`flex items-center gap-3 rounded-xl border p-3 ${ready ? "border-amber-600/70 bg-amber-950/25" : "border-violet-900/60 bg-violet-950/20"}`}>
            <span className={`flex w-9 shrink-0 justify-center ${ready ? "" : "opacity-60"}`}>
              <Pic k={r.make} base={1.9} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-bold text-zinc-100">{nameOf(r.make)}</span>
              <Gives k={r.make} />
              <Parts r={r} have={have} />
            </span>
            {ready && <Small onClick={() => onLay(r)}>Lay out</Small>}
          </div>
        );
      })}
    </section>
  );
}

/** What breaking gives every time: its gems and how many shards come with them. */
function pieces(key: string) {
  const out = breakdownOf(key, { int: (min) => min, chance: () => true });
  if (!out) return null;
  const [[gem, gems], ...shards] = Object.entries(out);
  return { gem, gems, shards: shards.reduce((sum, [, n]) => sum + n, 0) };
}

/** Rings, bracelets and amulets: three alike melt into a new one, or any is taken apart. */
function Artifacts({ c, busy, run, here }: Room) {
  const [key, setKey] = useState<string | null>(null);
  const [amount, setAmount] = useState(1);
  const things = c.items.filter((i) => wearOf(i.key) && itemKind(i.key) !== "gem");
  const cur = things.find((i) => i.key === key) ?? null;
  const n = cur ? Math.max(1, Math.min(amount, cur.quantity, JEWELS.maxTries)) : 0;
  const melts = Math.floor(n / JEWELS.artifactsToCombine);
  const top = Math.max(JEWELS.artifactMinLevel, Math.floor(c.skills.jewelcraft / JEWELS.artifactLevelShare));
  const apart = cur && pieces(cur.key);

  return (
    <section className="flex flex-col gap-3">
      <Heading title="Rings, bracelets and amulets" note="Tap a piece, choose how many, then melt it or take it apart." />
      {things.length === 0 ? (
        <Empty>No rings, bracelets or amulets in your bag.</Empty>
      ) : (
        <Tray
          things={things}
          taken={cur ? { [cur.key]: n } : {}}
          onTap={(k) => {
            setKey(k);
            setAmount(1);
          }}
          note={(k) => bonusText(wearOf(k)!.bonus)}
        />
      )}
      {things.length > 0 && (
        <Bench awake={cur !== null}>
          {!cur && <p className="text-sm text-zinc-400">Tap a piece above to take it in hand.</p>}
          {cur && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <Pic k={cur.key} base={1.7} />
                  <span className="flex flex-col">
                    <span className="font-bold text-amber-200">{cur.name}</span>
                    <Gives k={cur.key} />
                  </span>
                </span>
                <span className="ml-auto">
                  <Stepper value={n} min={1} max={Math.min(cur.quantity, JEWELS.maxTries)} onChange={setAmount} />
                </span>
              </div>
              {ONE_OF_A_KIND.includes(cur.key) ? (
                <p className="text-sm text-zinc-400">One of a kind: the jeweller will not melt it or take it apart.</p>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5 border-t border-violet-900/70 pt-3">
                    <p className="text-sm text-zinc-300">{`${JEWELS.artifactsToCombine} alike melt into a random new one, up to level ${top}.`}</p>
                    <Do disabled={busy || melts === 0} onClick={() => run("art", { action: "combine_artifacts", item: cur.key, times: melts })}>
                      {melts === 0 ? `To melt, choose ${JEWELS.artifactsToCombine} or more` : `Melt ${melts * JEWELS.artifactsToCombine}, get ${melts}`}
                    </Do>
                  </div>
                  {apart && (
                    <div className="flex flex-col gap-1.5 border-t border-violet-900/70 pt-3">
                      <p className="text-sm text-zinc-300">
                        <span>Taken apart, you get:</span> <span className="text-zinc-100">{nameOf(apart.gem)}</span> ×{apart.gems * n}
                        {apart.shards > 0 && <span>{`, shards: ${apart.shards * n}`}</span>}
                      </p>
                      <Do disabled={busy} onClick={() => run("art", { action: "break", item: cur.key, times: n })}>
                        {`Take apart: ${n}`}
                      </Do>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {here("art")}
        </Bench>
      )}
    </section>
  );
}

const glyph = (l: string) => (l === " " ? "␣" : l);

function Runes({ c, busy, run, here }: Room) {
  const [letter, setLetter] = useState<Letter | null>(null);
  const [amount, setAmount] = useState(1);
  const [gearId, setGearId] = useState<string | null>(null);
  const have = (k: string) => c.items.find((i) => i.key === k)?.quantity ?? 0;
  const stones = have("rune_stone");
  const max = Math.min(stones, JEWELS.maxTries);
  const n = Math.max(1, Math.min(amount, max));
  const pieces = c.gear.filter((g) => !g.listed && !g.equipped && !g.tempered && !g.poison);
  const enhanced = (g: (typeof pieces)[number]) => isEnhanced({ gems: g.gems.map((x) => x.key), signature: g.signature });
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const words = piece && !enhanced(piece) ? SIGNATURES.filter((sig) => !canSign({ kind: piece.kind, gems: [], signature: null }, sig) && sigFor(sig, c)) : [];
  const ready = (word: string) => Object.entries(runesFor(word)).every(([k, need]) => have(k) >= (need ?? 0));

  return (
    <>
      <section className="flex flex-col gap-3">
        <Heading title="Carve runes" note={`One rune stone makes one letter. Rune stones: ${stones}. Under each letter: how many you have.`} />
        <div className="grid grid-cols-7 gap-1.5 rounded-xl border border-violet-900/60 bg-violet-950/25 p-2">
          {LETTERS.map((l) => (
            <button
              key={l}
              type="button"
              aria-label={nameOf(runeKey(l))}
              aria-pressed={letter === l}
              onClick={() => setLetter(l)}
              className={`flex min-h-12 flex-col items-center justify-center rounded-lg border ${
                letter === l ? "border-amber-400 bg-amber-950/50" : "border-violet-900/60 bg-zinc-950/40 hover:border-violet-500"
              }`}
            >
              <span data-notr className={`text-lg leading-tight font-bold ${letter === l ? "text-amber-200" : "text-violet-300"}`}>
                {glyph(l)}
              </span>
              <span className={`text-[11px] tabular-nums ${have(runeKey(l)) > 0 ? "text-zinc-200" : "text-zinc-500"}`}>{have(runeKey(l))}</span>
            </button>
          ))}
        </div>
        <Bench awake={letter !== null}>
          {!letter && <p className="text-sm text-zinc-400">Tap a letter above.</p>}
          {letter && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-bold text-amber-200">{nameOf(runeKey(letter))}</span>
                  <span className="text-sm text-zinc-300">
                    <span>{bonusText(RUNES[letter].bonus)}</span>
                    <span className="text-zinc-500"> · </span>
                    <span className="text-zinc-400">{`level ${RUNES[letter].level}`}</span>
                  </span>
                </span>
                {stones > 0 && (
                  <span className="ml-auto">
                    <Stepper value={n} min={1} max={max} onChange={setAmount} />
                  </span>
                )}
              </div>
              {stones === 0 ? (
                <p className="text-sm text-rose-300">No rune stones. Dig them in the gem mines.</p>
              ) : (
                <>
                  <div>
                    <p className="text-sm text-zinc-300">
                      {n > 1 ? `Tries: ${n}. Chance of each: ${carveChance(c.skills.jewelcraft, letter)}%` : `Success chance: ${carveChance(c.skills.jewelcraft, letter)}%`}
                    </p>
                    <ChanceBar pct={carveChance(c.skills.jewelcraft, letter)} />
                  </div>
                  <p className="text-xs text-zinc-400">If a try fails, its rune stone splits.</p>
                  <Do disabled={busy} onClick={() => run("carve", { action: "carve", letter, times: n })}>
                    Carve
                  </Do>
                </>
              )}
            </>
          )}
          {here("carve")}
        </Bench>
      </section>

      <section className="flex flex-col gap-3">
        <Heading
          title="Sign gear"
          note="Spell a word with runes on a weapon, armour or shield that is not enhanced yet (no gem, no signature). It gets a new name, more power and a bonus. A failure loses the runes."
        />
        <WornHint />
        {!piece &&
          (pieces.length === 0 ? (
            <Empty>No gear to sign.</Empty>
          ) : (
            <GearChooser
              pieces={pieces.map((g) => ({ id: g.id, text: `${g.name} · power ${g.power}, level ${g.level}${enhanced(g) ? " ◆" : ""}` }))}
              label="Choose"
              onPick={setGearId}
            />
          ))}
        {piece && <InHand name={piece.name} level={piece.level} onChange={() => setGearId(null)} />}
        {piece && enhanced(piece) && <p className="text-amber-400">{ENHANCED_TEXT}</p>}
        {here("sign")}
        {piece &&
          [...words]
            .sort((a, b) => Number(ready(b.word)) - Number(ready(a.word)))
            .map((sig) => (
              <div key={sig.word} className={`flex items-center gap-3 rounded-xl border p-3 ${ready(sig.word) ? "border-amber-600/70 bg-amber-950/25" : "border-violet-900/60 bg-violet-950/20"}`}>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Word word={sig.word} have={have} />
                  <p className="text-sm text-zinc-300">
                    <span>{`+${sig.boost}% power`}</span>
                    <span className="text-zinc-500"> · </span>
                    <span>{bonusText(signatureBonus(sig.word))}</span>
                  </p>
                  <p className="text-xs text-zinc-400">{sig.description}</p>
                </div>
                {ready(sig.word) ? (
                  <Small
                    disabled={busy}
                    onClick={async () => {
                      if (await run("sign", { action: "sign", word: sig.word, gearId: piece.id })) setGearId(null);
                    }}
                  >
                    <span>Sign</span> <span>{signChance(c.skills.enchanting, sig.word)}%</span>
                  </Small>
                ) : (
                  <span className="max-w-20 shrink-0 text-right text-xs text-zinc-500">not enough runes</span>
                )}
              </div>
            ))}
      </section>
    </>
  );
}

/** A signature letter by letter: the runes you have are bright, the missing ones dim. */
function Word({ word, have }: { word: string; have: (k: string) => number }) {
  const letters = [...word];
  return (
    <p data-notr className="font-bold tracking-wider break-words">
      {letters.map((ch, i) => {
        const before = letters.slice(0, i).filter((x) => x === ch).length;
        return (
          <span key={i} className={have(runeKey(ch as Letter)) > before ? "text-violet-300" : "text-zinc-600"}>
            {glyph(ch)}
          </span>
        );
      })}
    </p>
  );
}

/** The piece of gear being worked on, with a way to take another. */
function InHand({ name, level, onChange }: { name: string; level: number; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-600/60 bg-amber-950/25 px-3 py-2">
      <p className="min-w-0">
        <span className="font-bold text-amber-200">{name}</span> <span className="text-sm text-zinc-400">{`level ${level}`}</span>
      </p>
      <Small onClick={onChange}>Another piece</Small>
    </div>
  );
}

function Enhance({ c, busy, run, here }: Room) {
  const [gearId, setGearId] = useState<string | null>(null);
  const pieces = c.gear.filter((g) => !g.listed && !g.equipped);
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const settable = c.items.filter((i) => setStats(i.key));
  const full = piece && isEnhanced({ gems: piece.gems.map((x) => x.key), signature: piece.signature });

  return (
    <section className="flex flex-col gap-3">
      <Heading title="Set into a piece of gear" note="Choose the piece, then what to set. One enhancement per piece. If it fails, only what you were setting is lost." />
      <WornHint />
      {pieces.length === 0 && <Empty>No gear. Make some at the forge, the tanner&apos;s or the bowyer&apos;s.</Empty>}
      {!piece && (
        <GearChooser
          pieces={pieces.map((g) => ({
            id: g.id,
            text: `${g.name} · level ${g.level}${g.gems.length ? ` ◆ ${g.gems.map((x) => x.name).join(", ")}` : ""}${g.signature ? ` ◆ ${g.signature}` : ""}`,
          }))}
          label="Choose"
          onPick={setGearId}
        />
      )}
      {piece && <InHand name={piece.name} level={piece.level} onChange={() => setGearId(null)} />}
      {here("set")}
      {full && <p className="text-amber-400">{ENHANCED_TEXT}</p>}
      {piece && !full && settable.length === 0 && <Empty>Nothing to set: no gems, creature parts or hides in your bag.</Empty>}
      {piece &&
        !full &&
        settable.map((g) => {
          const s = setStats(g.key)!;
          if (canSet([], g.key, null)) return null;
          return (
            <div key={g.key} className="flex items-center gap-3 rounded-xl border border-violet-900/60 bg-violet-950/20 px-3 py-2">
              <span className="flex w-9 shrink-0 justify-center">
                <Pic k={g.key} base={1.6} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-sm">
                <span className="font-bold text-zinc-100">
                  <span>{g.name}</span> <span className="font-normal text-zinc-400">×{g.quantity}</span>
                </span>
                <span className="text-zinc-300">
                  <span>{`${STAT_LABEL[s.stat]} +${s.bonus}`}</span>
                  <span className="text-zinc-500">, </span>
                  <span className="text-zinc-400">{`level +${s.level}`}</span>
                </span>
              </span>
              <Small
                disabled={busy}
                onClick={async () => {
                  if (await run("set", { action: "set_gem", item: g.key, gearId: piece.id })) setGearId(null);
                }}
              >
                <span>Set</span> <span>{setChance(c.skills.enchanting, s.level)}%</span>
              </Small>
            </div>
          );
        })}
      <p className="text-xs text-zinc-500">
        A gem gives its stone&apos;s stat, a creature part only its first stat, a hide Defense equal to its quality. The level is added to the piece&apos;s level. Rune signatures are on the Runes tab.
      </p>
    </section>
  );
}
