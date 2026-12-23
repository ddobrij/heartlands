"use client";

// The spell picker (in a fight, and heals and auras outside it), and the spellbook.

import { CLASSES } from "@/content/classes";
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
import type { CharacterView } from "@/server/game/character-view";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { postJson } from "./lib/api";
import { Btn } from "./ui";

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

/** Everything you can learn on your path, with what you know already. */
export function SpellBook({ c }: { c: CharacterView }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // The spell whose «forget» was tapped once: tap «yes» to confirm.
  const [asking, setAsking] = useState<SpellKey | null>(null);
  async function forget(k: SpellKey) {
    setAsking(null);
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
  const line = (Object.keys(SPELLS) as SpellKey[]).filter((k) => {
    const s: SpellDef = SPELLS[k];
    if (s.for === "all") return true;
    if (!c.heroClass) return false;
    return (
      s.for === c.heroClass ||
      (CLASSES[c.heroClass].masteries as string[]).includes(s.for)
    );
  });
  return (
    <div>
      <h3 className="font-bold">Spellbook</h3>
      <p className="text-xs text-zinc-500">
        Spell power ×{c.spellPower}: grows with Energy and your class&apos;s
        magic power. Only the spells you know are listed; all of them are in the
        Library («Spells and strikes»).
      </p>
      <p className="text-xs text-zinc-500">
        Spells from scrolls: {c.scrolls.length}/{SCROLL_RULES.slots}. To learn a new one when the book is full, forget one (free).
      </p>
      {note && <p className="text-amber-300">{note}</p>}
      {line.filter((k) => c.spells.includes(k)).length === 0 && (
        <p className="text-zinc-500">You know no spells yet.</p>
      )}
      {line
        .filter((k) => c.spells.includes(k))
        .map((k) => {
          const s: SpellDef = SPELLS[k];
          return (
            <p key={k}>
              <span className="text-violet-300">{s.name}</span>{" "}
              <span className="text-xs text-zinc-500">
                {spellText(s)} · level {s.level} · {spellSchool(s)}
              </span>
              {c.scrolls.includes(k) && (
                <>
                  {" "}
                  {asking === k ? (
                    <span className="text-xs text-red-300">
                      Forget it?{" "}
                      <button type="button" onClick={() => forget(k)} disabled={busy} className="text-red-400 underline">
                        yes
                      </button>{" "}
                      <button type="button" onClick={() => setAsking(null)} className="text-zinc-400 underline">
                        no
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAsking(k)}
                      disabled={busy || c.fight !== null}
                      className="text-xs text-red-400 underline disabled:text-zinc-600 disabled:no-underline"
                    >
                      forget
                    </button>
                  )}
                  {asking !== k && c.fight !== null && <span className="text-xs text-zinc-500"> (not in a fight)</span>}
                </>
              )}
            </p>
          );
        })}
    </div>
  );
}
