"use client";

// Who is here and what happens here: finds, kills, skill ups and what heroes say. Tap a hero to talk or fight.

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PLACE, PVP, pvpSpell } from "@/content/place";
import { SPELLS, paysStamina, type SpellDef } from "@/content/spells";
import type { CharacterView } from "@/server/game/character-view";
import { getJson, postJson } from "./lib/api";
import { Act, Btn, Divider, Icon } from "./ui";

type FeedData = {
  pvp: boolean;
  nearby: Foe[];
  feed: {
    id: string;
    who: string;
    name: string;
    level: number;
    kind: "act" | "say";
    text: string;
    at: string;
    mine: boolean;
  }[];
};

const time = (at: string) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export type Foe = { id: string; name: string; level: number; hp: number; maxHp: number; mana: number; maxMana: number };

const placeId = (c: CharacterView) => `${c.inCity ? c.city : ""}:${c.x}:${c.y}:${c.insideMine ?? ""}`;

// PlayersHere and PlaceFeed always show together and share one cache entry:
// only PlayersHere keeps the timer, so the place is asked for once every 15 s, not twice every 5 s.
function useFeed(c: CharacterView, poll = false) {
  return useQuery({
    queryKey: ["place", placeId(c)],
    queryFn: () => getJson<FeedData>("/api/place"),
    refetchInterval: poll ? 15_000 : false,
  });
}

/** Who is here: at the top of the place, above your own log. Tap one to face them. Empty during a fight. */
export function PlayersHere({ c, onPick }: { c: CharacterView; onPick?: (foe: Foe) => void }) {
  const q = useFeed(c, true);
  // Fighting a monster: nobody is in sight (the list from before the fight may still be in the cache). The timer goes on for the feed.
  const nearby = c.fight ? [] : (q.data?.nearby ?? c.nearby);
  return (
    <>
      {nearby.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-zinc-400">
          <span className="text-zinc-500">Players here:</span>
          {nearby.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPick?.(p)}
              disabled={!onPick}
              className="rounded border border-zinc-700 px-1.5 text-zinc-200 enabled:hover:border-sky-500"
            >
              <span data-notr>{p.name}</span>{" "}
              <span data-notr className="text-zinc-500">
                [<span className="text-rose-400">{p.hp}/{p.maxHp}</span> <span className="text-sky-400">{p.mana}/{p.maxMana}</span>]
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** What happened here lately: other heroes' blows, kills and words, below your actions.
 * Tap a hero's name to write to them right here. */
export function PlaceFeed({ c }: { c: CharacterView }) {
  const q = useFeed(c);
  const queryClient = useQueryClient();
  const feed = q.data?.feed ?? [];
  const [to, setTo] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toMe = (t: string) => t.toLowerCase().startsWith(`${c.name.toLowerCase()},`);

  async function send() {
    if (!to || !text.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      await postJson("/api/place", { action: "say", text: `${to}, ${text.trim()}` });
      setText("");
      setTo(null);
      await queryClient.invalidateQueries({ queryKey: ["place", placeId(c)] });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-0.5 rounded border border-zinc-800 p-2 text-sm">
      <p className="text-xs text-zinc-500">
        Here and now (last {PLACE.feedMinutes} min)
      </p>
      {to && (
        <form
          className="my-1 flex gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            void send();
          }}
        >
          <input
            autoFocus
            value={text}
            onChange={(ev) => setText(ev.target.value)}
            maxLength={PLACE.sayLength - to.length - 2}
            placeholder={`${to}, …`}
            aria-label="Write a message…"
            className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
          />
          <button type="submit" disabled={sending || !text.trim()} className="rounded border border-sky-700 px-3 text-sky-300 disabled:opacity-40">
            Say
          </button>
          <button type="button" onClick={() => setTo(null)} className="px-1 text-zinc-500" aria-label="Close">
            ✕
          </button>
        </form>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {feed.length === 0 && (
        <p className="text-xs text-zinc-600">
          Quiet. Nothing has happened here lately.
        </p>
      )}
      {feed.map((e) => (
        <p
          key={e.id}
          className={
            pvp(e)
              ? PVP_ROW[pvp(e)!]
              : e.kind === "say" && !e.mine && toMe(e.text)
                ? "rounded bg-violet-950/70 px-1"
                : e.mine
                  ? "opacity-80"
                  : ""
          }
        >
          <span className="text-xs text-zinc-600" data-notr>
            {time(e.at)}{" "}
          </span>
          {e.mine ? (
            <span data-notr className="text-emerald-300">
              {e.name}
            </span>
          ) : (
            <button
              type="button"
              data-notr
              onClick={() => {
                setTo(e.name);
                setError(null);
              }}
              className="text-sky-300 underline decoration-dotted underline-offset-2 hover:text-sky-200"
            >
              {e.name}
            </button>
          )}
          {e.kind === "say" ? (
            <>
              <span className="text-zinc-500">: </span>
              <span data-notr className="text-violet-200">
                {e.text}
              </span>
            </>
          ) : pvp(e) ? (
            <>
              {" "}
              <span aria-hidden className={PVP_MARK[pvp(e)!]}>
                {pvp(e) === "kill" ? "☠" : "⚔"}
              </span>{" "}
              <span className={PVP_TEXT[pvp(e)!]}>{e.text}</span>
            </>
          ) : / grows to \d+/.test(e.text) ? (
            <>
              {" "}
              <span className="font-bold text-red-400">▲ {e.text}</span>
            </>
          ) : (
            <>
              {" "}
              <span className="text-amber-200/80">{e.text}</span>
            </>
          )}
        </p>
      ))}
    </div>
  );
}

/** A hero attacking another hero, as the place feed tells it (see placeAction). */
type Pvp = "kill" | "hit" | "miss";
function pvp(e: { kind: string; text: string }): Pvp | null {
  if (e.kind !== "act") return null;
  if (/^killed /.test(e.text)) return "kill";
  if (/^attacked .+ and missed$/.test(e.text)) return "miss";
  if (/^hit .+ for \d+$/.test(e.text) || /^cast .+ on .+: \d+ damage$/.test(e.text)) return "hit";
  return null;
}
// Fights stand out: a red edge and a dark-red wash, brighter the more it hurt.
const PVP_ROW: Record<Pvp, string> = {
  hit: "rounded-r border-l-2 border-rose-500 bg-gradient-to-r from-rose-950/60 to-transparent py-0.5 pl-2",
  kill: "rounded-r border-l-2 border-red-400 bg-gradient-to-r from-red-900/70 to-transparent py-0.5 pl-2 shadow-[inset_4px_0_10px_-6px_rgba(248,113,113,0.8)]",
  miss: "rounded-r border-l-2 border-rose-800/70 bg-gradient-to-r from-rose-950/30 to-transparent py-0.5 pl-2",
};
const PVP_MARK: Record<Pvp, string> = {
  hit: "text-rose-400",
  kill: "text-red-300",
  miss: "text-rose-700",
};
const PVP_TEXT: Record<Pvp, string> = {
  hit: "font-semibold text-rose-300",
  kill: "font-bold text-red-300",
  miss: "italic text-rose-300/60",
};

/** Both: players on top, the feed below. */
export function PlacePanel({ c, onPick }: { c: CharacterView; onPick: (foe: Foe) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <PlayersHere c={c} onPick={onPick} />
      <PlaceFeed c={c} />
    </div>
  );
}

/** A separate screen for one hero: strike, cast a spell or say something. Any action takes you back to the place. */
export function PvpScreen({
  c,
  foe,
  busy,
  act,
  onDone,
}: {
  c: CharacterView;
  foe: Foe;
  busy: boolean;
  act: (url: string, body?: unknown) => Promise<boolean>;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const q = useFeed(c);
  const pvp = q.data?.pvp ?? false;
  const now = (q.data?.nearby ?? c.nearby).find((n) => n.id === foe.id);
  const here = Boolean(now);
  const f = now ?? foe;
  const spells = c.spells.filter((k) => pvpSpell(SPELLS[k]));
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Count the pause down on screen.
  // The screen opens fresh after every action, so the pause is read once when it opens.
  const [until] = useState(() => Date.now() + c.pvpWait * 1000);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((until - nowMs) / 1000));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["place", placeId(c)] });

  async function attack(spell: string | null) {
    await act("/api/place", spell ? { action: "attack", id: foe.id, spell } : { action: "attack", id: foe.id });
    await refresh();
    onDone();
  }

  async function say() {
    if (!text.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      await postJson("/api/place", { action: "say", text: `${foe.name}, ${text.trim()}` });
      await refresh();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-bold">
        <Icon name="person" className="text-zinc-300" />
        <span data-notr>{foe.name}</span>
        <span className="font-normal text-zinc-500">
          <span>level</span> {f.level}
        </span>
      </h2>
      <p className="-mt-2 flex gap-4" data-notr>
        <span className="text-rose-400">
          <Icon name="health" className="mr-1" />
          {f.hp}/{f.maxHp}
        </span>
        <span className="text-sky-400">
          <Icon name="mana" className="mr-1" />
          {f.mana}/{f.maxMana}
        </span>
      </p>
      {!here && <p className="text-zinc-500">That hero is not here any more.</p>}

      {here && pvp && (
        <div className="flex flex-col gap-2">
          <Btn onClick={() => attack(null)} disabled={busy || left > 0} tone="danger" className="w-full py-3">
            <Icon name="arena" className="mr-1" />
            {left > 0 ? <span>{`Strike (${left} s)`}</span> : "Strike"}
          </Btn>
          {spells.map((k) => {
            const sp: SpellDef = SPELLS[k];
            const pay = paysStamina(sp) ? c.stamina : c.mana;
            return (
              <Btn key={k} onClick={() => attack(k)} disabled={busy || left > 0 || pay < sp.cost} className="w-full py-2">
                <span>{sp.name}</span>{" "}
                <span className="text-zinc-500">
                  ({sp.cost} {paysStamina(sp) ? <span>stamina</span> : <span>mana</span>})
                </span>
              </Btn>
            );
          })}
          <p className="text-xs text-zinc-500">
            {`One blow or one spell at a time, then ${PVP.cooldownSeconds} s to catch your breath. They do not strike back by themselves. Whoever brings the other to 0 health takes all the gold they carry (the bank is safe); the beaten hero wakes up in the capital and may not leave a city for ${PVP.cityLockMinutes} min.`}
          </p>
        </div>
      )}
      {here && !pvp && <p className="text-xs text-zinc-500">Heroes do not fight here. Go out into the wilds.</p>}

      {here && (
        <form
          className="flex gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            void say();
          }}
        >
          <input
            value={text}
            onChange={(ev) => setText(ev.target.value)}
            maxLength={PLACE.sayLength - foe.name.length - 2}
            placeholder="Write a message…"
            className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
          />
          <button type="submit" disabled={sending || !text.trim()} className="rounded border border-sky-700 px-3 text-sky-300 disabled:opacity-40">
            Say
          </button>
        </form>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <Divider />
      <Act onClick={onDone}>« Back</Act>
    </div>
  );
}
