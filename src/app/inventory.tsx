"use client";

// The inventory: everything you carry in one list (what is worn lives on the Equipment page). Filter by group, search
// by name, tick several things and apply one action to all of them.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { GEAR, type GearKind } from "@/content/smithing";
import type { CharacterView } from "@/server/game/character-view";
import { Icon } from "./ui";
import { ScrollDown } from "./scroll-down";
import { GEAR_ICON, itemIcon, type IconRef } from "@/content/icons";
import { ITEMS, type ItemDef } from "@/content/items";
import { SPELLS, scrollSpell } from "@/content/spells";
import { bonusText, isUnique, wornStats } from "@/server/game/jewels";
import { foodOf, foodText } from "@/content/food";
import { GEAR_KEY, itemKind } from "@/content/item-kinds";
import { KindChips, type KindChoice } from "./kind-filter";
import { BagMeter } from "./bag-meter";
import { useNameMatch } from "./translator";
import { GearDetails, GearExtras, ItemDetails, METAL_TONE } from "./item-details";
import { STAT_LABEL } from "@/content/jewels";

/** Whether the first-aid kit is folded; remembered on this device. */
const KIT_FOLDED_KEY = "kit-folded";

type Group = KindChoice;
type Action = "wear" | "drop";
type Act = (url: string, body?: unknown) => Promise<boolean>;

type Row = {
  id: string;
  group: Exclude<Group, "all">;
  name: string;
  /** Short facts under the name, one line. */
  line: ReactNode;
  /** The one button on the row: Wear, Read, Eat, Drink. */
  primary?: ReactNode;
  /** More controls that show when the row is opened. */
  extra?: ReactNode;
  note: string;
  gear: boolean;
  broken?: boolean;
  quantity?: number;
  color?: string;
  icon: IconRef;
  details?: (close: () => void) => ReactNode;
};

/** Herbs green, wood brown, metals red, gems violet. */
export function materialColor(key: string) {
  const def = (ITEMS as Record<string, ItemDef>)[key];
  if (!def) return "";
  if (def.herb) return "text-emerald-400";
  if (def.wood) return "text-amber-600";
  if (def.metal) return "text-red-400";
  if (def.gem) return "text-violet-400";
  return "";
}

/** A small button on a card: "Wear", "Read", "Drink"… */
function CardBtn({ onClick, disabled, children, tone = "sky", small = false }: { onClick: () => void; disabled?: boolean; children: ReactNode; tone?: "sky" | "green" | "amber" | "red" | "plain"; small?: boolean }) {
  const colors = {
    sky: "border-sky-600/70 bg-sky-950/60 text-sky-200 hover:border-sky-400",
    green: "border-emerald-600/70 bg-emerald-950/60 text-emerald-200 hover:border-emerald-400",
    amber: "border-amber-600/70 bg-amber-950/60 text-amber-200 hover:border-amber-400",
    red: "border-rose-600/70 bg-rose-950/60 text-rose-200 hover:border-rose-400",
    plain: "border-zinc-700 bg-zinc-900/60 text-zinc-300 hover:border-zinc-500",
  }[tone];
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      className={`${small ? "h-8 shrink-0 rounded-md px-2.5 text-xs" : "min-h-9 rounded-lg px-3 py-1.5 text-sm"} border font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${colors}`}
    >
      {children}
    </button>
  );
}

export function Inventory({
  c,
  busy,
  messages,
  act: rawAct,
}: {
  c: CharacterView;
  busy: boolean;
  messages: ReactNode;
  act: Act;
}) {
  const [group, setGroup] = useState<Group>("all");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sure, setSure] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  /** Which card the last answer belongs to: it shows under that card. */
  const [lastId, setLastId] = useState<string | null>(null);
  /** A short-lived note at the bottom with the answer, when the card it belongs to is gone (worn, eaten up…). */
  const [toast, setToast] = useState(false);
  const [kitFolded, setKitFolded] = useState(() => typeof window !== "undefined" && localStorage.getItem(KIT_FOLDED_KEY) === "1");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const matches = useNameMatch();
  const on = (id: string | null): Act => async (url, body) => {
    setLastId(id);
    setToast(false);
    const ok = await rawAct(url, body);
    clearTimeout(toastTimer.current);
    setToast(true);
    toastTimer.current = setTimeout(() => setToast(false), 6000);
    return ok;
  };
  // The page opens from its top; the timer stops with it.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    return () => clearTimeout(toastTimer.current);
  }, []);

  const rows: Row[] = [
    // Gear on sale lives at the market, not in the bag.
    ...c.gear
      .filter((g) => !g.listed && !g.equipped)
      .map((g) => {
        const broken = g.durability <= 0;
        const id = `g:${g.id}`;
        const act = on(id);
        const tooHigh = g.level > c.level;
        return {
          id,
          group: "gear" as const,
          icon: { name: GEAR_ICON[g.kind] ?? "broadsword", tint: broken ? "text-red-400" : "text-zinc-300" },
          name: (g.title ? `«${g.title}» ` : "") + g.name + (g.grade ? ` +${g.grade}` : "") + (g.tempered ? ` (tempered ${g.tempered})` : ""),
          gear: true,
          broken,
          line: (
            <>
              {GEAR[g.kind as GearKind] && <span>{STAT_LABEL[GEAR[g.kind as GearKind].stat]}</span>} +{g.power} · <span>{`level ${g.level}`}</span>
              <GearExtras g={g} />
              {g.poison > 0 && <span className="text-lime-400"> · ☠ {`poison ${g.poison}`}</span>}
              {broken && <span className="font-semibold text-rose-400"> · broken</span>}
            </>
          ),
          primary: (
            <CardBtn small tone="green" disabled={busy || tooHigh || broken} onClick={() => act("/api/bag", { action: "wear", gear: [g.id], items: [] })}>
              Wear
            </CardBtn>
          ),
          details: (close: () => void) => <GearDetails g={g} heroLevel={c.level} onClose={close} />,
          note: `${g.metals.startsWith("Found on") || Object.keys(g.bonus).length > 0 ? g.metals : `Made by ${g.maker} from ${g.metals}.`}${g.signedBy ? ` Signed by ${g.signedBy}.` : ""}${g.gemmedBy ? ` Stones set by ${g.gemmedBy}.` : ""}`,
        };
      }),
    ...c.items.map((i) => {
      const id = `i:${i.key}`;
      const act = on(id);
      const def = (ITEMS as Record<string, ItemDef>)[i.key];
      const spell = scrollSpell(i.key);
      const art = wornStats(i.key);
      return {
        id,
        icon: itemIcon(i.key),
        group: itemKind(i.key),
        name: i.name,
        gear: false,
        quantity: i.quantity,
        color: materialColor(i.key),
        line: (
          <>
            {/* What matters most first; the pawnshop price only when there is nothing else to say. */}
            {def?.metal ? (
              <MetalTag m={def.metal} />
            ) : foodOf(i.key) ? (
              <span className="text-emerald-400/80">{foodText(foodOf(i.key)!)}</span>
            ) : art ? (
              <span>
                <span>{`level ${art.level}:`}</span> <Bonus text={bonusText(art.bonus)} />
              </span>
            ) : spell && c.spells.includes(spell) ? (
              <span>you know it</span>
            ) : (
              <span>{`${i.price} gold each at the pawnshop`}</span>
            )}
            {art && isUnique(i.key) && <span className="text-violet-300"> · unique</span>}
          </>
        ),
        primary:
          spell && !c.spells.includes(spell) ? (
            <CardBtn small tone="amber" disabled={busy || SPELLS[spell].level > c.level} onClick={() => act("/api/scroll", { item: i.key })}>
              Read
            </CardBtn>
          ) : foodOf(i.key) ? (
            <CardBtn small tone="green" disabled={busy} onClick={() => act("/api/eat", { item: i.key, quantity: 1 })}>
              Eat
            </CardBtn>
          ) : art ? (
            <CardBtn small tone="green" disabled={busy || art.level > c.level} onClick={() => act("/api/artifact", { action: "wear", item: i.key })}>
              Wear
            </CardBtn>
          ) : undefined,
        extra: foodOf(i.key) && i.quantity > 1 ? <EatControl item={i.key} have={i.quantity} busy={busy} act={act} /> : undefined,
        note: i.description,
        details: (close: () => void) => <ItemDetails i={i} known={c.spells} heroLevel={c.level} onClose={close} />,
      };
    }),
  ];
  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => (group === "all" || r.group === group) && matches(r.name, q));
  const elixirs: Row[] = c.elixirs.map((e) => {
    const id = `e:${e.id}`;
    const act = on(id);
    return {
      id,
      group: "potion" as const,
      name: e.name,
      gear: false,
      quantity: e.quantity,
      icon: { name: "", tint: "" },
      line: e.poison > 0 ? "throw it in a fight" : `${e.price} gold each at the pawnshop`,
      primary:
        e.poison === 0 ? (
          <CardBtn small tone="green" disabled={busy} onClick={() => act("/api/elixir", { id: e.id, action: "drink" })}>
            Drink
          </CardBtn>
        ) : undefined,
      extra: (
        <CardBtn small tone="plain" disabled={busy} onClick={() => act("/api/elixir", { id: e.id, action: "drop" })}>
          Pour out
        </CardBtn>
      ),
      note: "",
    };
  });
  const chosen = rows.filter((r) => picked.has(r.id));
  /** Something is ticked: the bar with the actions is out, and a tap on a row ticks it too. */
  const selecting = chosen.length > 0;
  const allShownPicked = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const answerHere = (id: string) => lastId === id && (shown.some((r) => r.id === id) || (!kitFolded && elixirs.some((e) => e.id === id)));
  /** Answers to the last action go under its card; if the card is gone, into the note at the bottom. Older answers (from other pages) stay on top. */
  const answerOnTop = !lastId;
  const answerInToast = !!lastId && !answerHere(lastId) && toast;

  function foldKit() {
    localStorage.setItem(KIT_FOLDED_KEY, kitFolded ? "0" : "1");
    setKitFolded(!kitFolded);
  }
  function toggle(id: string) {
    setSure(false);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function pickAll() {
    setSure(false);
    // Only what the filter shows; things ticked under another filter stay ticked.
    setPicked((prev) => {
      const next = new Set(prev);
      for (const r of shown) {
        if (allShownPicked) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });
  }
  function stopSelecting() {
    setPicked(new Set());
    setSure(false);
  }
  async function apply(action: Action) {
    if (action === "drop" && !sure) {
      setSure(true);
      return;
    }
    const gear = chosen.filter((r) => r.gear).map((r) => r.id.slice(2));
    const items = chosen.filter((r) => !r.gear).map((r) => r.id.slice(2));
    if (await on(null)("/api/bag", { action, gear, items })) setPicked(new Set());
    setSure(false);
  }

  function renderRow(r: Row) {
    const potion = r.id.startsWith("e:");
    const isPicked = picked.has(r.id);
    const isOpen = opened === r.id && !selecting;
    const canPick = !potion;
    return (
      <div key={r.id} className={`${isPicked ? "bg-sky-950/50" : isOpen ? "bg-zinc-800/30" : ""} ${r.broken ? "border-l-2 border-l-rose-500/70" : ""}`}>
        <div
          role="button"
          tabIndex={0}
          aria-expanded={selecting ? undefined : isOpen}
          onClick={() => (!selecting ? setOpened(isOpen ? null : r.id) : canPick && toggle(r.id))}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (!selecting) setOpened(isOpen ? null : r.id);
              else if (canPick) toggle(r.id);
            }
          }}
          className={`flex cursor-pointer items-center gap-2.5 px-2.5 py-2 hover:bg-zinc-800/30 ${selecting && potion ? "opacity-50" : ""}`}
        >
          {canPick && (
            // The whole left edge of the row is the tick, easy to hit with a thumb.
            <label className="-my-2 flex w-7 shrink-0 cursor-pointer items-center justify-center self-stretch" onClick={(e) => e.stopPropagation()}>
              <input type="checkbox" aria-label={`Select ${r.name}`} className="h-5 w-5 cursor-pointer accent-sky-500" checked={isPicked} onChange={() => toggle(r.id)} />
            </label>
          )}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-800/80">
            {potion ? <span aria-hidden>🧪</span> : <Icon name={r.icon.name} size="1.25em" className={r.icon.tint} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-sm font-semibold leading-tight ${r.color ?? ""}`}>{r.name}</p>
            {/* Gear may give many things: its line wraps, so no bonus is cut off. */}
            <p className={`${r.gear ? "" : "truncate "}text-[11px] leading-tight text-zinc-500`}>{r.line}</p>
          </div>
          {r.quantity !== undefined && r.quantity > 1 && <span className="shrink-0 text-xs font-bold text-zinc-400">×{r.quantity}</span>}
          {!selecting && r.primary}
          {!selecting && (
            <span aria-hidden className="shrink-0 text-xs text-zinc-600">
              {isOpen ? "▴" : "▾"}
            </span>
          )}
        </div>
        {isOpen && (
          <div className="flex flex-col gap-2 px-3 pb-3">
            {r.extra && <div className="flex flex-wrap items-center gap-2">{r.extra}</div>}
            {r.note && !r.details && <p className="text-xs text-zinc-500">{r.note}</p>}
            {r.details?.(() => setOpened(null))}
          </div>
        )}
        {answerHere(r.id) && <div className="px-3 pb-2 text-sm">{messages}</div>}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-3 ${selecting ? "pb-28" : ""}`}>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span aria-hidden>🎒</span>
        <span>Inventory</span>
      </h2>
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
        <BagMeter bag={c.bag} />
      </div>

      {rows.length > 0 && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">
              🔍
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name"
              className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 pl-9 pr-9 outline-none focus:border-sky-500"
            />
            {search && (
              <button type="button" aria-label="Clear the search" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 px-1 text-lg text-zinc-500 hover:text-zinc-200">
                ×
              </button>
            )}
          </div>
        </div>
      )}
      <KindChips pills keys={rows.map((r) => (r.gear ? GEAR_KEY : r.id.slice(2)))} value={group} onChange={setGroup} />

      {answerOnTop && messages}

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
          {q ? "Nothing with that name." : "Nothing here yet."}
        </p>
      ) : (
        <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 bg-zinc-900/60 px-2.5 text-sm text-zinc-300">
            <span className="flex w-7 shrink-0 justify-center">
              <input type="checkbox" className="h-5 w-5 cursor-pointer accent-sky-500" checked={allShownPicked} onChange={pickAll} />
            </span>
            <span>Select all</span>
            {!selecting && <span className="ml-auto text-right text-xs text-zinc-500">Tick what you need</span>}
          </label>
          {shown.map((r) => renderRow(r))}
        </div>
      )}

      {/* The first-aid kit: its own space, without a limit, apart from the bag. */}
      <h2 className="mt-2 text-lg font-bold">
        <button type="button" onClick={foldKit} aria-expanded={!kitFolded} className="flex min-h-10 w-full items-center gap-2 text-left">
          <span aria-hidden>🧪</span>
          <span>First-aid kit</span>
          <span className="ml-auto text-sm font-semibold text-zinc-400">×{elixirs.reduce((n, e) => n + (e.quantity ?? 1), 0)}</span>
          <span aria-hidden className="w-6 text-center text-sm text-zinc-400">
            {kitFolded ? "▾" : "▴"}
          </span>
        </button>
      </h2>
      <p className="-mt-2 text-xs text-zinc-500">Elixirs and poison vials. The kit has no limit and takes no places in the bag.</p>
      {kitFolded ? null : elixirs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">No elixirs yet. Brew them at the Alchemist&apos;s Lab.</p>
      ) : (
        <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
          {elixirs.map((r) => renderRow(r))}
        </div>
      )}

      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-700 bg-zinc-950/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_20px_rgba(0,0,0,0.35)] backdrop-blur">
          <div className="mx-auto flex max-w-xl flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">{`Picked: ${chosen.length}`}</span>
              <button type="button" onClick={stopSelecting} className="min-h-8 px-1 text-sky-400 hover:underline">
                Unselect all
              </button>
            </div>
            {sure ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-red-400">Thrown things are gone for good. Press again to confirm.</p>
                <div className="grid grid-cols-2 gap-2">
                  <CardBtn tone="plain" onClick={() => setSure(false)}>
                    Cancel
                  </CardBtn>
                  <CardBtn tone="red" disabled={busy} onClick={() => apply("drop")}>
                    {`Throw away ${chosen.length}?`}
                  </CardBtn>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <CardBtn tone="green" disabled={busy || chosen.length === 0 || !chosen.some((r) => r.gear)} onClick={() => apply("wear")}>
                  Wear
                </CardBtn>
                <CardBtn tone="red" disabled={busy || chosen.length === 0} onClick={() => apply("drop")}>
                  Throw away
                </CardBtn>
              </div>
            )}
          </div>
        </div>
      )}
      {answerInToast && (
        <div
          role="status"
          className="fixed inset-x-3 z-40 mx-auto max-w-xl rounded-xl border border-amber-700/60 bg-zinc-950/95 p-3 pr-9 shadow-lg backdrop-blur"
          style={{ bottom: selecting ? (sure ? 132 : 108) : 16 }}
        >
          {messages}
          <button type="button" aria-label="Close" onClick={() => setToast(false)} className="absolute right-2 top-1.5 px-1 text-lg text-zinc-500 hover:text-zinc-200">
            ×
          </button>
        </div>
      )}
      {!answerInToast && <ScrollDown lift={selecting ? (sure ? 120 : 96) : 0} />}
    </div>
  );
}

/** "Attack +4" under an ore: red for blades, blue for armour. */
function MetalTag({ m }: { m: NonNullable<ItemDef["metal"]> }) {
  return (
    <span className={METAL_TONE[m.kind]}>
      <span>{m.kind === "any" ? "Attack and defense" : STAT_LABEL[m.kind]}</span> +{m.power}
    </span>
  );
}

/** "Strength +15, Life +20" with each part on its own, so each is translated. */
function Bonus({ text }: { text: string }) {
  const parts = text.split(", ");
  return (
    <>
      {parts.map((p, i) => (
        <span key={p}>
          {i > 0 && ", "}
          <span>{p}</span>
        </span>
      ))}
    </>
  );
}

/** "Eat" for herbs and nuts: one, or several at once. */
function EatControl({ item, have, busy, act }: { item: string; have: number; busy: boolean; act: Act }) {
  const [n, setN] = useState("");
  const count = Math.min(have, Math.max(1, Number(n || 1)));
  return (
    <span className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <input
        inputMode="numeric"
        aria-label="How many to eat"
        className="h-8 w-14 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-center text-zinc-100 placeholder:text-zinc-600"
        value={n}
        placeholder="1"
        onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 3))}
      />
      <CardBtn small tone="green" disabled={busy} onClick={async () => (await act("/api/eat", { item, quantity: count })) && setN("")}>
        Eat
      </CardBtn>
    </span>
  );
}
