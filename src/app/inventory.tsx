"use client";

// The inventory: everything you carry in one list. Filter by group, search
// by name, tick several things and apply one action to all of them.

import { useState, type ReactNode } from "react";
import { GEAR, type GearKind } from "@/content/smithing";
import type { CharacterView } from "@/server/game/character-view";
import { Icon } from "./ui";
import { ScrollDown } from "./scroll-down";
import { GEAR_ICON, itemIcon, type IconRef } from "@/content/icons";
import { ITEMS, type ItemDef } from "@/content/items";
import { SPELLS, scrollSpell } from "@/content/spells";
import { ARTIFACT_SLOTS } from "@/content/jewels";
import { bonusText, isUnique, wornStats } from "@/server/game/jewels";
import { foodOf, foodText } from "@/content/food";
import { GEAR_KEY, itemKind } from "@/content/item-kinds";
import { KindChips, type KindChoice } from "./kind-filter";
import { BagMeter } from "./bag-meter";
import { useNameMatch } from "./translator";
import { GearDetails, ItemDetails, METAL_TONE } from "./item-details";
import { STAT_LABEL } from "@/content/jewels";

type Group = KindChoice;
type Action = "wear" | "takeoff" | "drop";
type Act = (url: string, body?: unknown) => Promise<boolean>;

type Row = {
  id: string;
  group: Exclude<Group, "all">;
  name: string;
  /** Short facts under the name. */
  line: ReactNode;
  /** Small coloured marks after the name: worn, broken, unique… */
  badges: ReactNode;
  /** The buttons on the card. */
  buttons: ReactNode;
  note: string;
  gear: boolean;
  worn?: boolean;
  broken?: boolean;
  quantity?: number;
  color?: string;
  icon: IconRef;
  details: (close: () => void) => ReactNode;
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
function CardBtn({ onClick, disabled, children, tone = "sky" }: { onClick: () => void; disabled?: boolean; children: ReactNode; tone?: "sky" | "green" | "amber" | "red" | "plain" }) {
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
      className={`min-h-9 rounded-lg border px-3 py-1.5 text-sm font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${colors}`}
    >
      {children}
    </button>
  );
}

function Badge({ children, tone }: { children: ReactNode; tone: string }) {
  return <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${tone}`}>{children}</span>;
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
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sure, setSure] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  /** Which card the last answer belongs to: it shows under that card. */
  const [lastId, setLastId] = useState<string | null>(null);
  const matches = useNameMatch();
  const on = (id: string | null): Act => (url, body) => {
    setLastId(id);
    return rawAct(url, body);
  };

  const rows: Row[] = [
    // Gear on sale lives at the market, not in the bag.
    ...c.gear
      .filter((g) => !g.listed)
      .map((g) => {
        const broken = g.durability <= 0;
        const id = `g:${g.id}`;
        const act = on(id);
        const tooHigh = g.level > c.level;
        return {
          id,
          group: "gear" as const,
          icon: { name: GEAR_ICON[g.kind] ?? "broadsword", tint: broken ? "text-red-400" : g.equipped ? "text-emerald-300" : "text-zinc-300" },
          name: (g.title ? `«${g.title}» ` : "") + g.name + (g.grade ? ` +${g.grade}` : "") + (g.tempered ? ` (tempered ${g.tempered})` : ""),
          gear: true,
          worn: g.equipped,
          broken,
          line: (
            <>
              {GEAR[g.kind as GearKind] && <span>{STAT_LABEL[GEAR[g.kind as GearKind].stat]}</span>} +{g.power} · <span>{`level ${g.level}`}</span>
              {g.gems.length > 0 && <span className="text-violet-400"> · ◆ {g.gems.map((x) => x.name).join(", ")}</span>}
              {g.poison > 0 && <span className="text-lime-400"> · ☠ {`poison ${g.poison}`}</span>}
            </>
          ),
          badges: (
            <>
              {g.equipped && <Badge tone="border-emerald-600/60 bg-emerald-950/60 text-emerald-300">worn</Badge>}
              {broken && <Badge tone="border-rose-600/60 bg-rose-950/60 text-rose-300">broken</Badge>}
              {tooHigh && <Badge tone="border-zinc-700 bg-zinc-900 text-zinc-400">{`from level ${g.level}`}</Badge>}
            </>
          ),
          buttons: g.equipped ? (
            <CardBtn tone="plain" disabled={busy} onClick={() => act("/api/bag", { action: "takeoff", gear: [g.id], items: [] })}>
              Take off
            </CardBtn>
          ) : (
            <CardBtn tone="green" disabled={busy || tooHigh || broken} onClick={() => act("/api/bag", { action: "wear", gear: [g.id], items: [] })}>
              Wear
            </CardBtn>
          ),
          details: (close: () => void) => <GearDetails g={g} heroLevel={c.level} onClose={close} />,
          note: `${g.metals.startsWith("Found on") ? g.metals : `Made by ${g.maker} from ${g.metals}`}.${g.signedBy ? ` Signed by ${g.signedBy}.` : ""}${g.gemmedBy ? ` Stones set by ${g.gemmedBy}.` : ""}`,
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
            <span>{`${i.price} gold each at the pawnshop`}</span>
            {def?.metal && <MetalTag m={def.metal} />}
            {foodOf(i.key) && <span> · {`Eat: ${foodText(foodOf(i.key)!)} each.`}</span>}
            {art && (
              <span>
                {" "}
                · <span>{`level ${art.level}:`}</span> <Bonus text={bonusText(art.bonus)} />
              </span>
            )}
          </>
        ),
        badges: (
          <>
            {spell && c.spells.includes(spell) && <Badge tone="border-zinc-700 bg-zinc-900 text-zinc-400">you know it</Badge>}
            {art && isUnique(i.key) && <Badge tone="border-violet-600/60 bg-violet-950/60 text-violet-300">unique</Badge>}
          </>
        ),
        buttons: (
          <>
            {spell && !c.spells.includes(spell) && (
              <CardBtn tone="amber" disabled={busy || SPELLS[spell].level > c.level} onClick={() => act("/api/scroll", { item: i.key })}>
                Read the scroll
              </CardBtn>
            )}
            {foodOf(i.key) && <EatControl item={i.key} have={i.quantity} busy={busy} act={act} />}
            {art && (
              <CardBtn tone="green" disabled={busy || art.level > c.level} onClick={() => act("/api/artifact", { action: "wear", item: i.key })}>
                Wear
              </CardBtn>
            )}
          </>
        ),
        note: i.description,
        details: (close: () => void) => <ItemDetails i={i} known={c.spells} heroLevel={c.level} onClose={close} />,
      };
    }),
  ];
  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => (group === "all" || r.group === group) && matches(r.name, q));
  const elixirs = (group === "potion" || group === "all") ? c.elixirs.filter((e) => matches(e.name, q)) : [];
  const chosen = rows.filter((r) => picked.has(r.id));
  const allShownPicked = shown.length > 0 && shown.every((r) => picked.has(r.id));
  const answerHere = (id: string) => lastId === id && (shown.some((r) => r.id === id) || elixirs.some((e) => `e:${e.id}` === id));
  const answerOnTop = !lastId || !answerHere(lastId);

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
    setPicked(allShownPicked ? new Set() : new Set(shown.map((r) => r.id)));
  }
  function stopSelecting() {
    setSelecting(false);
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

  return (
    <div className={`flex flex-col gap-3 ${selecting ? "pb-28" : ""}`}>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span aria-hidden>🎒</span>
        <span>Inventory</span>
      </h2>
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
        <BagMeter bag={c.bag} />
      </div>
      <Worn c={c} busy={busy} act={on("top")} />

      {(rows.length > 0 || c.elixirs.length > 0) && (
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
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
              aria-pressed={selecting}
              className={`h-10 shrink-0 rounded-lg border px-3 text-sm font-semibold ${selecting ? "border-sky-400 bg-sky-900/60 text-sky-100" : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-sky-600"}`}
            >
              {selecting ? "✓ Done" : "☑ Select"}
            </button>
          )}
        </div>
      )}
      <KindChips pills keys={rows.map((r) => (r.gear ? GEAR_KEY : r.id.slice(2)))} extra={c.elixirs.length > 0 ? ["potion"] : []} value={group} onChange={setGroup} />
      {selecting && <p className="text-xs text-zinc-500">Tap things to pick them, then choose what to do at the bottom.</p>}

      {answerOnTop && messages}

      {elixirs.length > 0 && (
        <div className="flex flex-col gap-2">
          {elixirs.map((e) => {
            const id = `e:${e.id}`;
            const act = on(id);
            return (
              <div key={e.id} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-800/80 text-2xl">
                    🧪
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{e.name}</p>
                    {e.poison > 0 && <p className="text-xs text-zinc-500">throw it in a fight</p>}
                  </div>
                  <span className="shrink-0 rounded-md bg-zinc-800 px-2 py-0.5 text-sm font-bold text-zinc-200">×{e.quantity}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {e.poison === 0 && (
                    <CardBtn tone="green" disabled={busy} onClick={() => act("/api/elixir", { id: e.id, action: "drink" })}>
                      Drink
                    </CardBtn>
                  )}
                  <CardBtn tone="plain" disabled={busy} onClick={() => act("/api/elixir", { id: e.id, action: "drop" })}>
                    Pour out
                  </CardBtn>
                </div>
                {answerHere(id) && <div className="mt-2">{messages}</div>}
              </div>
            );
          })}
        </div>
      )}
      {shown.length === 0 && elixirs.length === 0 && (
        <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-zinc-500">
          {group === "potion" ? "No elixirs yet. Brew them at the Alchemist's Lab." : q ? "Nothing with that name." : "Nothing here yet."}
        </p>
      )}

      <div className="flex flex-col gap-2">
        {shown.map((r) => {
          const isPicked = picked.has(r.id);
          const isOpen = opened === r.id;
          return (
            <div
              key={r.id}
              className={`rounded-xl border p-3 transition-colors ${
                isPicked ? "border-sky-400 bg-sky-950/40" : r.broken ? "border-rose-900/70 bg-zinc-900/40" : r.worn ? "border-emerald-700/60 bg-emerald-950/20" : "border-zinc-800 bg-zinc-900/40"
              } ${selecting ? "cursor-pointer" : ""}`}
              onClick={selecting ? () => toggle(r.id) : undefined}
            >
              <div className="flex items-start gap-3">
                {selecting && (
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.name}`}
                    className="mt-3 h-5 w-5 shrink-0 cursor-pointer accent-sky-500"
                    checked={isPicked}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggle(r.id)}
                  />
                )}
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-800/80">
                  <Icon name={r.icon.name} size="1.7em" className={r.icon.tint} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`font-semibold leading-snug ${r.color ?? ""}`}>{r.name}</p>
                    {r.quantity !== undefined && <span className="shrink-0 rounded-md bg-zinc-800 px-2 py-0.5 text-sm font-bold text-zinc-200">×{r.quantity}</span>}
                  </div>
                  <p className="text-xs text-zinc-500">{r.line}</p>
                  <div className="mt-1 flex flex-wrap gap-1 empty:hidden">{r.badges}</div>
                </div>
              </div>
              {!selecting && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {r.buttons}
                  <button
                    type="button"
                    onClick={() => setOpened(isOpen ? null : r.id)}
                    aria-expanded={isOpen}
                    className="ml-auto min-h-9 rounded-lg px-2 text-sm text-sky-400 hover:underline"
                  >
                    {isOpen ? "▴ Hide" : "▾ More"}
                  </button>
                </div>
              )}
              {isOpen && !selecting ? r.details(() => setOpened(null)) : !selecting && <p className="mt-1 text-xs text-zinc-600">{r.note}</p>}
              {answerHere(r.id) && <div className="mt-2">{messages}</div>}
            </div>
          );
        })}
      </div>

      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-700 bg-zinc-950/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_20px_rgba(0,0,0,0.35)] backdrop-blur">
          <div className="mx-auto flex max-w-xl flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-300">{`Picked: ${chosen.length}`}</span>
              <button type="button" onClick={pickAll} className="text-sky-400 hover:underline">
                {allShownPicked ? "Unselect all" : "Select all"}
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
              <div className="grid grid-cols-3 gap-2">
                <CardBtn tone="green" disabled={busy || chosen.length === 0} onClick={() => apply("wear")}>
                  Wear
                </CardBtn>
                <CardBtn tone="plain" disabled={busy || chosen.length === 0} onClick={() => apply("takeoff")}>
                  Take off
                </CardBtn>
                <CardBtn tone="red" disabled={busy || chosen.length === 0} onClick={() => apply("drop")}>
                  Throw away
                </CardBtn>
              </div>
            )}
          </div>
        </div>
      )}
      <ScrollDown lift={selecting ? (sure ? 120 : 96) : 0} />
    </div>
  );
}

/** "· Attack +4" after an ore: red for blades, blue for armour. */
function MetalTag({ m }: { m: NonNullable<ItemDef["metal"]> }) {
  return (
    <span className={METAL_TONE[m.kind]}>
      {" "}
      · <span>{m.kind === "any" ? "Attack and defense" : STAT_LABEL[m.kind]}</span> +{m.power}
    </span>
  );
}

const SLOT_LABEL: Record<string, string> = { art1: "Artifact 1:", art2: "Artifact 2:", art3: "Artifact 3:" };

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
        className="h-9 w-14 rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-center text-zinc-100 placeholder:text-zinc-600"
        value={n}
        placeholder="1"
        onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 3))}
      />
      <CardBtn tone="green" disabled={busy} onClick={async () => (await act("/api/eat", { item, quantity: count })) && setN("")}>
        Eat
      </CardBtn>
    </span>
  );
}

/** The three artifact slots: rings, bracelets, amulets or gems. */
function Worn({ c, busy, act }: { c: CharacterView; busy: boolean; act: Act }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-semibold text-zinc-400">Artifacts</p>
      <div className="grid grid-cols-3 gap-2">
        {ARTIFACT_SLOTS.map((slot) => {
          const key = c.worn[slot];
          const w = key ? wornStats(key) : null;
          const icon = key ? itemIcon(key) : null;
          return key && w && icon ? (
            <div key={slot} className="flex flex-col items-center gap-1 rounded-xl border border-amber-700/50 bg-amber-950/20 p-2 text-center">
              <Icon name={icon.name} size="1.6em" className={icon.tint} />
              <span className="text-xs font-semibold leading-tight text-amber-300">{(ITEMS as Record<string, ItemDef>)[key]?.name}</span>
              <span className="text-[11px] leading-tight text-zinc-500">
                <Bonus text={bonusText(w.bonus)} />
              </span>
              <button type="button" onClick={() => act("/api/artifact", { action: "remove", slot })} disabled={busy} className="mt-auto text-xs text-sky-400 hover:underline disabled:opacity-40">
                take off
              </button>
            </div>
          ) : (
            <div key={slot} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-700 p-2 text-center text-xs text-zinc-600">
              <span aria-hidden className="text-lg">◇</span>
              <span>{SLOT_LABEL[slot].slice(0, -1)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
