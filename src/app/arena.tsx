"use client";

// The Proving Grounds: open duel challenges, the rating table and the Horned Champion.

import { useSpellOrder } from "./spells";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ARENA, BOSS, DUEL, RING, RING_WAYS, TOURNAMENT, inRing, winnings, type RingWay } from "@/content/arena";
import { heroMark } from "@/content/classes";
import { SPELLS, duelSpell, type SpellDef, paysStamina } from "@/content/spells";
import type { CharacterView } from "@/server/game/character-view";
import { getJson } from "./lib/api";
import { Act, Btn, ClanTag, Divider } from "./ui";

type ArenaData = {
  me: { rating: number; wins: number; losses: number; cooldown: number };
  challenges: { id: string; mine: boolean; name: string; tag?: string | null; level: number; title: string; rating: number; stake: number }[];
  top: { name: string; tag?: string | null; level: number; title: string; rating: number; wins: number; losses: number }[];
  boss: { hp: number; maxHp: number; respawnAt: string | null; myDamage: number; best: { name: string; damage: number }[]; here: boolean; tracks: string | null; moveIn: number; wait: number; atGate: boolean };
  rewards: { count: number; xp: number; gold: number; items: string[] };
  tournament: {
    startsAt: string;
    tier: { name: string; from: number; to: number; fee: number; prize: number } | null;
    joined: boolean;
    entrants: { name: string; level: number }[];
    last: { startsAt: string; log: { tier: string; lines: string[] }[] } | null;
  };
};

function untilText(iso: string) {
  const s = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

export function ArenaPanel({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const here = !c.inCity && !c.insideMine && c.x === ARENA.x && c.y === ARENA.y;
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["arena"], queryFn: () => getJson<ArenaData>("/api/arena"), refetchInterval: c.ring ? 4_000 : 15_000, enabled: here });
  const [stake, setStake] = useState("");
  // The Champion's own screen, like a hero's in the wilds: open while you face it.
  const [facing, setFacing] = useState(false);
  const { sort: sortSpells } = useSpellOrder(c);
  if (!here) return null;
  const doAct = async (body: unknown) => {
    const ok = await act("/api/arena", body);
    queryClient.invalidateQueries({ queryKey: ["arena"] });
    return ok;
  };
  const d = data.data;
  const mine = d?.challenges.find((x) => x.mine);
  const attackSpells = sortSpells(c.spells).filter((k) => duelSpell(SPELLS[k]) && !["stun", "laststand", "mirror"].includes((SPELLS[k] as SpellDef).kind));
  const t = d?.tournament;

  const rewards = d && d.rewards.count > 0 && (
    <Btn onClick={() => doAct({ action: "claim" })} disabled={busy} tone="gold" className="mt-1 w-full py-2">
      Collect your share: {d.rewards.xp} experience, {d.rewards.gold} gold{d.rewards.items.length > 0 && ` and ${d.rewards.items.length} prize${d.rewards.items.length > 1 ? "s" : ""}`}
    </Btn>
  );

  if (c.ring) {
    const me = c.ring;
    const b = d?.boss;
    // Diagonal steps only for heroes who keep them on in their display settings.
    const diagonal = !c.hiddenUi.includes("diagonal");
    const gate = me.x === RING.gate.x && me.y === RING.gate.y;

    if (facing && b) {
      return (
        <BossScreen
          c={c}
          boss={b}
          busy={busy}
          spells={attackSpells}
          onStrike={async (spell) => {
            await doAct(spell ? { action: "boss", spell } : { action: "boss" });
            setFacing(false);
          }}
          onBack={() => setFacing(false)}
        />
      );
    }

    return (
      <div className="flex flex-col gap-3 rounded border border-red-900 p-2 text-sm">
        <p className="font-bold text-red-300">
          🏟 {ARENA.name} · field [{me.x}, {me.y}]
        </p>
        {gate ? (
          <Btn onClick={() => doAct({ action: "leave_ring" })} disabled={busy} tone="go" className="w-full py-3">
            🚪 Leave the field
          </Btn>
        ) : (
          <p className="text-xs text-zinc-500">
            The way out is the gate ▲ at [{RING.gate.x}, {RING.gate.y}].
          </p>
        )}
        {b?.here && (
          <button
            type="button"
            onClick={() => setFacing(true)}
            disabled={busy}
            className="flex flex-col gap-1 rounded border-2 border-red-500 bg-red-950/60 px-3 py-2 text-left shadow-lg shadow-red-900/40 enabled:hover:border-red-300"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-base font-bold text-red-200">
                🐂 <span>{BOSS.name}</span>
              </span>
              <span data-notr className="text-sm text-rose-300">
                {b.hp}/{b.maxHp}
              </span>
            </span>
            <span className="h-2 w-full rounded bg-zinc-800">
              <span className="block h-2 rounded bg-red-600" style={{ width: `${(100 * b.hp) / b.maxHp}%` }} />
            </span>
            <span className="text-xs font-bold text-amber-300">
              ⚔ Tap to fight
              {b.moveIn > 0 && <span className="font-normal text-zinc-400"> {`· walks off in ${b.moveIn} s`}</span>}
            </span>
          </button>
        )}
        <div data-notr translate="no" className="grid w-fit grid-cols-3 gap-1 self-center text-center">
          {PAD.map((w, i) =>
            w && !diagonal && w.length === 2 ? (
              <span key={w} className="h-11 w-11" />
            ) : w ? (
              <Btn
                key={w}
                onClick={() => doAct({ action: "ring_step", direction: w })}
                disabled={busy || !inRing(me.x + RING_WAYS[w].dx, me.y + RING_WAYS[w].dy)}
                className="h-11 w-11 px-0 py-0"
              >
                {w.toUpperCase()}
              </Btn>
            ) : (
              <span key={i} className="flex h-11 w-11 items-center justify-center text-zinc-600">
                {busy ? "…" : "+"}
              </span>
            ),
          )}
        </div>
        <RingMap at={me} boss={!!b?.here} mark={heroMark(c.heroClass, c.mastery)} />
        <div>
          <p className="font-bold">{BOSS.name}</p>
          {!b ? null : b.respawnAt ? (
            <p className="text-zinc-500">Slain! Comes back in about {untilText(b.respawnAt)}, where it fell.</p>
          ) : b.here ? (
            <p className="text-red-300">
              The Horned Champion is here! Tap it to fight.
              {b.moveIn > 0 && <span className="text-amber-300"> {`It walks off in ${b.moveIn} s.`}</span>}
            </p>
          ) : b.tracks ? (
            <p className="text-amber-300">Fresh tracks: the Horned Champion went {b.tracks}.</p>
          ) : (
            <p className="text-zinc-500">
              It is somewhere on the field ({b.hp} / {b.maxHp} health). Walk around and look for it; where it has just stood you will see which way it
              went.
            </p>
          )}
          <p className="text-xs text-zinc-500">
            Health {c.hp}/{c.maxHp} · mana {c.mana} · stamina {c.stamina}
          </p>
          {b && b.best.length > 0 && <p className="text-xs text-zinc-500">Most damage: {b.best.map((x) => `${x.name} ${x.damage}`).join(", ")}</p>}
          {rewards}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded border border-red-900 p-2 text-sm">
      <Btn onClick={() => doAct({ action: "enter_ring" })} disabled={busy} tone="go" className="w-full py-3">
        🚪 Walk onto the field ({RING.size}×{RING.size})
      </Btn>
      <p className="font-bold text-red-300">🏟 {ARENA.name}</p>
      {d && (
        <p className="text-zinc-400">
          Your rating: <span className="text-amber-300">{d.me.rating}</span> · {d.me.wins} wins, {d.me.losses} losses
        </p>
      )}

      <div>
        <p className="font-bold">Duels</p>
        <p className="text-xs text-zinc-500">
          Raise a banner and wait, or accept someone&apos;s. Both fight at full health and mana; your real health is not touched. The winner takes both stakes
          minus {DUEL.feePercent}%. 10 seconds between duels.
        </p>
        {mine ? (
          <p>
            Your banner is up{mine.stake ? ` (stake ${mine.stake} gold)` : ""}.{" "}
            <Act onClick={() => doAct({ action: "cancel" })} disabled={busy}>
              lower it
            </Act>
          </p>
        ) : (
          <div className="mt-1 flex items-center gap-2">
            <input
              inputMode="numeric"
              value={stake}
              onChange={(e) => setStake(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="stake"
              className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5"
            />
            <Btn onClick={() => doAct({ action: "challenge", stake: Number(stake || 0) })} disabled={busy} tone="gold" className="px-3 py-1">
              Raise a banner
            </Btn>
          </div>
        )}
        {d?.challenges
          .filter((x) => !x.mine)
          .map((x) => (
            <p key={x.id}>
              ⚔ <ClanTag tag={x.tag} />
              {x.name} <span className="text-zinc-500">· level {x.level} {x.title} · rating {x.rating}</span>
              {x.stake > 0 && <span className="text-amber-300"> · stake {x.stake} (win {winnings(x.stake) - x.stake})</span>}{" "}
              <Act onClick={() => doAct({ action: "accept", id: x.id })} disabled={busy || (d?.me.cooldown ?? 0) > 0 || c.gold < x.stake}>
                » accept
              </Act>
            </p>
          ))}
        {d && d.challenges.filter((x) => !x.mine).length === 0 && <p className="text-zinc-600">No banners up right now.</p>}
      </div>

      <Divider />
      <div>
        <p className="font-bold">Tournament</p>
        <p className="text-xs text-zinc-500">
          Twice a day, at {TOURNAMENT.hoursUtc.map((h) => `${h}:00`).join(" and ")} UTC. Heroes of one level group fight a knock-out bracket of duels;
          your real health is not touched. The pot (fees and the arena&apos;s prize) goes {TOURNAMENT.shares[0]}% to the winner, {TOURNAMENT.shares[1]}% to
          second place and {TOURNAMENT.shares[2]}% to each semi-finalist. The winner also gets a Victor&apos;s Laurel. Results come by letter.
        </p>
        {t && (
          <>
            <p>
              Next: in {untilText(t.startsAt)}{" "}
              <span className="text-zinc-500">({new Date(t.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} your time)</span>
            </p>
            {t.tier && (
              <p className="text-zinc-400">
                Your group: <span className="text-amber-300">{t.tier.name}</span> (levels {t.tier.from}–{t.tier.to === 999 ? "+" : t.tier.to}) · fee{" "}
                {t.tier.fee} gold · arena prize {t.tier.prize} gold
              </p>
            )}
            {t.tier &&
              (t.joined ? (
                <p className="text-emerald-300">
                  You are signed up.{" "}
                  <Act onClick={() => doAct({ action: "leave" })} disabled={busy}>
                    take my name off
                  </Act>
                </p>
              ) : (
                <Btn onClick={() => doAct({ action: "join" })} disabled={busy || c.gold < t.tier.fee} tone="gold" className="mt-1 px-3 py-1">
                  Sign up ({t.tier.fee} gold)
                </Btn>
              ))}
            <p className="text-xs text-zinc-500">
              Signed up in your group: {t.entrants.length ? t.entrants.map((e) => `${e.name} [${e.level}]`).join(", ") : "nobody yet"}
            </p>
            {t.last && t.last.log.length > 0 && (
              <details className="mt-1">
                <summary className="cursor-pointer text-sky-400">Last tournament</summary>
                {t.last.log.map((g) => (
                  <div key={g.tier} className="mt-1">
                    {g.lines.map((l, i) => (
                      <p key={i} className={i === 0 || i === g.lines.length - 1 ? "text-zinc-300" : "text-xs text-zinc-500"}>
                        {l}
                      </p>
                    ))}
                  </div>
                ))}
              </details>
            )}
          </>
        )}
      </div>

      <Divider />
      <div>
        <p className="font-bold">{BOSS.name}</p>
        {d?.boss.respawnAt ? (
          <p className="text-zinc-500">Slain! Comes back in about {untilText(d.boss.respawnAt)}, where it fell.</p>
        ) : (
          d && (
            <p className="text-xs text-zinc-500">
              It roams the field of the Proving Grounds ({RING.size}×{RING.size}) · {d.boss.hp} / {d.boss.maxHp} health · your damage {d.boss.myDamage}.
            </p>
          )
        )}
        {rewards}
      </div>

      <Divider />
      <div>
        <p className="font-bold">Best duelists</p>
        {d?.top.length ? (
          d.top.map((t, i) => (
            <p key={t.name}>
              {i + 1}. <ClanTag tag={t.tag} />
              {t.name} <span className="text-zinc-500">· level {t.level} {t.title} · {t.rating} ({t.wins}–{t.losses})</span>
            </p>
          ))
        ) : (
          <p className="text-zinc-600">Nobody has fought here yet.</p>
        )}
      </div>
    </div>
  );
}

/** Facing the Champion: one blow or one spell, then back to the field. Like facing a hero in the wilds. */
function BossScreen({
  c,
  boss,
  busy,
  spells,
  onStrike,
  onBack,
}: {
  c: CharacterView;
  boss: ArenaData["boss"];
  busy: boolean;
  spells: string[];
  onStrike: (spell: string | null) => Promise<void>;
  onBack: () => void;
}) {
  // Count both pauses down on screen, from when the screen opened.
  const [opened] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const gone = Math.floor((nowMs - opened) / 1000);
  const wait = Math.max(0, boss.wait - gone);
  const leaves = boss.moveIn > 0 ? Math.max(0, boss.moveIn - gone) : 0;
  return (
    <div className="flex flex-col gap-3 rounded border border-red-900 p-2">
      <h2 className="flex items-center gap-2 font-bold text-red-200">
        🐂 <span>{BOSS.name}</span>
      </h2>
      <div className="h-2 w-full rounded bg-zinc-800">
        <div className="h-2 rounded bg-red-600" style={{ width: `${(100 * boss.hp) / boss.maxHp}%` }} />
      </div>
      <p className="-mt-2 text-xs text-zinc-500">
        {boss.hp} / {boss.maxHp} health · your damage {boss.myDamage}
      </p>
      {boss.moveIn > 0 && (
        <p className="text-amber-300">{leaves > 0 ? `It walks off in ${leaves} s.` : "It is walking off…"}</p>
      )}
      <Btn onClick={() => onStrike(null)} disabled={busy || wait > 0 || c.hp <= 1} tone="danger" className="w-full py-3">
        {wait > 0 ? <span>{`⚔ Strike (${wait} s)`}</span> : "⚔ Strike"}
      </Btn>
      {spells.map((k) => {
        const sp: SpellDef = SPELLS[k as keyof typeof SPELLS];
        const pay = paysStamina(sp) ? c.stamina : c.mana;
        return (
          <Btn key={k} onClick={() => onStrike(k)} disabled={busy || wait > 0 || pay < sp.cost} className="w-full py-2">
            <span>{sp.name}</span>{" "}
            <span className="text-zinc-500">
              ({sp.cost} {paysStamina(sp) ? <span>stamina</span> : <span>mana</span>})
            </span>
          </Btn>
        );
      })}
      <p className="text-xs text-zinc-500">
        {`One blow or one spell, then ${RING.strikeSeconds} s to catch your breath. It strikes back for real, stays ${RING.moveSeconds} s and walks off: follow its tracks. One life for everyone: ${BOSS.rewardXp.toLocaleString("en")} experience and ${BOSS.rewardGold.toLocaleString("en")} gold are shared by damage, and the killing blow wins the Champion's Horn.`}
      </p>
      <Divider />
      <Act onClick={onBack}>« Back to the field</Act>
    </div>
  );
}

const PAD: (RingWay | null)[] = ["nw", "n", "ne", "w", null, "e", "sw", "s", "se"];

/** The field, north at the top: @ is you (red when the Champion stands with you), ▲ the gate. */
function RingMap({ at, boss, mark }: { at: { x: number; y: number }; boss: boolean; mark: string }) {
  const rows = [];
  for (let y = RING.size; y >= 1; y--) {
    const cells = [];
    for (let x = 1; x <= RING.size; x++) {
      const me = x === at.x && y === at.y;
      const gate = x === RING.gate.x && y === RING.gate.y;
      cells.push(
        <span key={x} className={me ? (boss ? "font-bold text-red-400" : "font-bold text-emerald-400") : gate ? "text-amber-500" : "text-zinc-700"}>
          {me ? mark : gate ? "▲" : "·"}
        </span>,
      );
    }
    rows.push(
      <div key={y} className="flex justify-center gap-[0.35rem] leading-none">
        {cells}
      </div>,
    );
  }
  return (
    <div data-notr translate="no" className="font-mono text-xs">
      {rows}
    </div>
  );
}
