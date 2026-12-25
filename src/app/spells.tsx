"use client";

// The spell picker (in a fight, and heals and auras outside it), and the spellbook.

import { CITY_DEFS, type CityKey } from "@/content/world";
import {
  SCROLL_RULES,
  SPELLS,
  spellSchool,
  hpCeiling,
  spellText,
  type SpellDef,
  type SpellKey,
  paysStamina,
} from "@/content/spells";
import { SPELL_ICON, SPELL_PARTS, spellPart, type SpellPart } from "@/content/spell-icons";
import type { CharacterView } from "@/server/game/character-view";
import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useState, useSyncExternalStore } from "react";
import { postJson } from "./lib/api";
import book from "./spells.module.css";
import { Btn, Icon } from "./ui";

type Act = (url: string, body?: unknown) => Promise<boolean>;

// The hero's own spell order, kept on this device: the first spell is the one picked when a fight starts.
const orderKey = (hero: string) => `spell-order:${hero}`;
const orderListeners = new Set<() => void>();
function subscribeOrder(fn: () => void) {
  orderListeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    orderListeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

/** Sorts spells by the hero's chosen order and moves one up or down among the ones shown. */
export function useSpellOrder(c: CharacterView) {
  const raw = useSyncExternalStore(
    subscribeOrder,
    () => localStorage.getItem(orderKey(c.name)) ?? "",
    () => "",
  );
  const order = raw ? raw.split(",") : [];
  const rank = (k: SpellKey) => {
    const i = order.indexOf(k);
    return i >= 0 ? i : 1000 + c.spells.indexOf(k);
  };
  const sort = (list: SpellKey[]) => [...list].sort((a, b) => rank(a) - rank(b));
  /** Swap `k` with its neighbour in `shown` (dir −1 up, +1 down); `first` puts it on top. */
  const move = (k: SpellKey, shown: SpellKey[], dir: -1 | 1 | "first") => {
    const full = sort(c.spells);
    const at = shown.indexOf(k);
    let next: SpellKey[];
    if (dir === "first") {
      next = [k, ...full.filter((x) => x !== k)];
    } else {
      const other = shown[at + dir];
      if (!other) return;
      next = full.map((x) => (x === k ? other : x === other ? k : x));
    }
    localStorage.setItem(orderKey(c.name), next.join(","));
    orderListeners.forEach((fn) => fn());
  };
  return { sort, move };
}

/** The list with ↑ ↓ and «first» for each spell. */
function SpellOrder({ shown, move, onDone }: { shown: SpellKey[]; move: ReturnType<typeof useSpellOrder>["move"]; onDone: () => void }) {
  return (
    <div className="rounded border border-violet-900 bg-zinc-950 p-2 text-sm">
      <p className="mb-1 text-xs text-zinc-500">The top spell is chosen when a fight starts.</p>
      {shown.map((k, i) => (
        <div key={k} className="flex items-center gap-1 py-0.5">
          <span className="w-5 text-right text-zinc-600">{i + 1}.</span>
          <span className="min-w-0 flex-1 truncate text-violet-300">{(SPELLS[k] as SpellDef).name}</span>
          <button type="button" onClick={() => move(k, shown, "first")} disabled={i === 0} className="rounded border border-zinc-700 px-2 disabled:opacity-30" title="First">
            ★
          </button>
          <button type="button" onClick={() => move(k, shown, -1)} disabled={i === 0} className="rounded border border-zinc-700 px-2 disabled:opacity-30">
            ↑
          </button>
          <button type="button" onClick={() => move(k, shown, 1)} disabled={i === shown.length - 1} className="rounded border border-zinc-700 px-2 disabled:opacity-30">
            ↓
          </button>
        </div>
      ))}
      <button type="button" onClick={onDone} className="mt-1 text-xs text-zinc-400 underline">
        Done
      </button>
    </div>
  );
}

/** Where the hero's open door stands, in words. */
function doorPlace(d: NonNullable<CharacterView["door"]>) {
  if (d.inCity) return CITY_DEFS[d.city as CityKey]?.name ?? "a city";
  return `[${Math.abs(d.y)}${d.y >= 0 ? "N" : "S"} / ${Math.abs(d.x)}${d.x >= 0 ? "E" : "W"}]`;
}

/**
 * One box to choose a spell and a button to cast it. In a fight: every spell.
 * Outside a fight: heals, auras and forms, always shown (a heal waits while health is full).
 */
export function SpellPicker({
  c,
  busy,
  act,
  outside = false,
}: {
  c: CharacterView;
  busy: boolean;
  act: Act;
  outside?: boolean;
}) {
  const [chosen, setChosen] = useState<SpellKey | "">("");
  const [ordering, setOrdering] = useState(false);
  const { sort, move } = useSpellOrder(c);
  const list = sort(
    outside ? c.spells.filter((k) => ["heal", "aura", "form", "door"].includes(SPELLS[k].kind)) : c.spells.filter((k) => !["door", "form"].includes(SPELLS[k].kind)),
  );
  if (list.length === 0) return null;
  const key = chosen && list.includes(chosen) ? chosen : list[0];
  const s: SpellDef = SPELLS[key];
  const pay = paysStamina(s) ? c.stamina : c.mana;
  // A heal waits for a wound; a form waits for full health and does not add up with itself.
  const full = outside && (s.kind === "form" ? c.hp < c.maxHp || c.hp >= hpCeiling(c) : s.kind === "heal" && c.hp >= c.maxHp);
  const doorAt = outside && c.door && list.includes("door") ? doorPlace(c.door) : null;
  return (
    <div className="flex flex-col gap-1">
      {outside && <p className="text-sm text-zinc-500">Spells:</p>}
      <div className="flex gap-2">
        <select
          value={key}
          onChange={(e) => setChosen(e.target.value as SpellKey)}
          title={spellText(s)}
          className="min-w-0 flex-1 rounded border border-violet-800 bg-zinc-900 px-2 py-2 text-violet-300"
        >
          {list.map((k) => {
            const sp: SpellDef = SPELLS[k];
            return (
              <option key={k} value={k}>
                {sp.name} — {sp.cost} {paysStamina(sp) ? "stamina" : "mana"}
              </option>
            );
          })}
        </select>
        <Btn
          onClick={() => act("/api/fight/cast", { spell: key })}
          disabled={busy || pay < s.cost || full}
          className="px-4 py-2"
        >
          ✨ Cast
        </Btn>
        {list.length > 1 && (
          <button
            type="button"
            onClick={() => setOrdering((o) => !o)}
            title="Spell order"
            className="rounded border border-violet-800 px-2 text-violet-300"
          >
            ⇅
          </button>
        )}
      </div>
      {doorAt && (
        // An open door is always in sight, whichever spell is picked: the pick is lost on other screens (Teleport, a fight).
        <div className="flex items-center gap-2 text-xs text-violet-400">
          <p className="min-w-0 flex-1">{s.kind === "door" ? `Your door stands at ${doorAt}. Cast to step back through it.` : `Your door stands at ${doorAt}.`}</p>
          {s.kind !== "door" && (
            <Btn onClick={() => act("/api/fight/cast", { spell: "door" })} disabled={busy || c.mana < SPELLS.door.cost} className="px-3 py-1">
              {`Step back: ${SPELLS.door.cost} mana`}
            </Btn>
          )}
        </div>
      )}
      {outside && s.kind === "door" && !c.door && <p className="text-xs text-violet-400">No door is open. Cast to open one here.</p>}
      {outside && s.kind === "form" && <p className="text-xs text-violet-400">{spellText(s)}</p>}
      {ordering && <SpellOrder shown={list} move={move} onDone={() => setOrdering(false)} />}
      {!outside && (
        <p className="text-xs text-zinc-500">
          {spellText(s)} · mana {c.mana}/{c.maxMana} · stamina {c.stamina}/
          {c.maxStamina} · power ×{c.spellPower}
        </p>
      )}
    </div>
  );
}

/** Pictures in one row of the spellbook (grid-cols-4). */
const COLUMNS = 4;

/** The spells the hero knows, as pictures: tap one and its description opens right under its row. */
export function SpellBook({ c }: { c: CharacterView }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState<SpellKey | null>(null);
  const [help, setHelp] = useState(false);
  // The spell whose «forget» was tapped once: tap «yes» to confirm.
  const [asking, setAsking] = useState<SpellKey | null>(null);
  async function forget(k: SpellKey) {
    setAsking(null);
    setOpen(null);
    setBusy(true);
    try {
      const data = await postJson<{ character: CharacterView; log?: string[] }>("/api/scroll", { forget: k });
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
      setNote(data.log?.[0] ?? null);
    } catch (err) {
      setNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }
  const known = (Object.keys(SPELLS) as SpellKey[]).filter((k) => c.spells.includes(k));
  const parts: { key: string; name: string; spells: SpellKey[] }[] = (Object.keys(SPELL_PARTS) as SpellPart[])
    .map((p) => ({ key: p, name: SPELL_PARTS[p], spells: known.filter((k) => !c.scrolls.includes(k) && spellPart(SPELLS[k]) === p) }))
    .filter((p) => p.spells.length > 0);
  const tap = (k: SpellKey) => {
    setAsking(null);
    setNote(null);
    setOpen(open === k ? null : k);
  };
  const card = (k: SpellKey) => {
    const s: SpellDef = SPELLS[k];
    const icon = SPELL_ICON[k];
    return (
      <div id="spell-card" className={`${book.card} col-span-full rounded-xl border p-3 ${icon.tint}`}>
        <div className="flex items-start gap-3">
          <Icon name={icon.name} size="2.25rem" className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{s.name}</p>
            <p className="text-xs italic text-zinc-400">{s.description}</p>
          </div>
          <button type="button" onClick={() => tap(k)} aria-label="Close" className="-mr-1 -mt-1 px-2 py-1 text-zinc-400">
            ✕
          </button>
        </div>
        <p className="mt-2 text-sm text-zinc-100">{spellText(s)}</p>
        <p className="mt-1 text-xs text-zinc-400">
          <span>level {s.level}</span> · <span>{spellSchool(s)}</span>
        </p>
        {c.scrolls.includes(k) && (
          <div className="mt-2 border-t border-zinc-800 pt-2 text-sm">
            {asking === k ? (
              <div className="flex items-center gap-2 text-red-300">
                <span className="flex-1">Forget it?</span>
                <button type="button" onClick={() => forget(k)} disabled={busy} className="rounded border border-red-500 px-4 py-1 text-red-400">
                  yes
                </button>
                <button type="button" onClick={() => setAsking(null)} className="rounded border border-zinc-600 px-4 py-1 text-zinc-300">
                  no
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAsking(k)}
                  disabled={busy || c.fight !== null}
                  className="text-red-400 underline disabled:text-zinc-600 disabled:no-underline"
                >
                  forget
                </button>
                {c.fight !== null && <span className="text-xs text-zinc-500"> (not in a fight)</span>}
              </>
            )}
          </div>
        )}
      </div>
    );
  };
  const grid = (spells: SpellKey[], slots = 0) => {
    const at = open ? spells.indexOf(open) : -1;
    const cells = Math.max(spells.length, slots);
    // The card goes after the last tile of the tapped tile's row, so the tapped picture stays right above it.
    const after = at < 0 ? -1 : Math.min(cells, (Math.floor(at / COLUMNS) + 1) * COLUMNS) - 1;
    return (
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: cells }, (_, i) => {
          const k = spells[i];
          return (
            <Fragment key={k ?? `free-${i}`}>
              {k ? (
                <button
                  type="button"
                  onClick={() => tap(k)}
                  aria-expanded={open === k}
                  aria-controls={open === k ? "spell-card" : undefined}
                  className="flex min-w-0 flex-col items-center gap-1 text-center"
                >
                  <span className={`${book.rune} ${open === k ? book.lit : ""} ${SPELL_ICON[k].tint}`}>
                    <Icon name={SPELL_ICON[k].name} size="2.6rem" />
                  </span>
                  <span className={`w-full hyphens-auto break-words text-[11px] leading-tight ${open === k ? "text-zinc-100" : "text-zinc-400"}`}>
                    {(SPELLS[k] as SpellDef).name}
                  </span>
                </button>
              ) : (
                <div className="flex flex-col items-center gap-1 text-center">
                  <span className={`${book.rune} ${book.free} text-zinc-600`} />
                  <span className="text-[11px] leading-tight text-zinc-500">empty</span>
                </div>
              )}
              {i === after && open && card(open)}
            </Fragment>
          );
        })}
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h3 className="flex-1 font-bold">Spellbook</h3>
        <span className="text-xs text-violet-300">
          <span>Spell power</span> <span>×{c.spellPower}</span>
        </span>
        <button
          type="button"
          onClick={() => setHelp((h) => !h)}
          aria-expanded={help}
          aria-label="About the spellbook"
          className="h-7 w-7 rounded-full border border-violet-800 text-sm text-violet-300"
        >
          ?
        </button>
      </div>
      {help && (
        <div className="flex flex-col gap-1 text-xs text-zinc-400">
          <p>
            Spell power ×{c.spellPower}: grows with Energy and your class&apos;s
            magic power. Only the spells you know are listed; all of them are in the
            Library («Spells and strikes»).
          </p>
          <p>
            Spells from scrolls: {c.scrolls.length}/{SCROLL_RULES.slots}. To learn a new one when the book is full, forget one (free).
          </p>
        </div>
      )}
      {note && <p className="text-amber-300">{note}</p>}
      {known.length === 0 && <p className="text-zinc-500">You know no spells yet.</p>}
      {parts.map((p) => (
        <section key={p.key} className="flex flex-col gap-2">
          <h4 className={book.part}>{p.name}</h4>
          {grid(p.spells)}
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <h4 className={book.part}>
          <span>From scrolls</span> <span>{`${c.scrolls.length}/${SCROLL_RULES.slots}`}</span>
        </h4>
        {grid(known.filter((k) => c.scrolls.includes(k)), SCROLL_RULES.slots)}
      </section>
    </div>
  );
}
