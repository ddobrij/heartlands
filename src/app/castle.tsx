"use client";

// A castle: who holds it, the siege times, and during a siege the gate and the citadel.

import { useSpellOrder } from "./spells";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CASTLES, CASTLE_TRAVEL_STAMINA, GUARDS, SIEGE, SIEGE_DAYS, castleAt } from "@/content/castles";
import { SPELLS, duelSpell, paysStamina, type SpellDef } from "@/content/spells";
import type { CharacterView } from "@/server/game/character-view";
import { formatCoords } from "@/server/game/world";
import { getJson } from "./lib/api";
import { Act, Btn, ClanTag, Divider, Menu } from "./ui";

export type CastlesData = {
  siege: { on: true; endsAt: string } | { on: false; startsAt: string };
  myLuck: number;
  castles: { key: string; name: string; x: number; y: number; level: number; luck: number; owner: { name: string; tag: string; mine: boolean } | null }[];
  here: {
    key: string;
    maxHp: number;
    gateHp: number;
    citadelHp: number;
    role: "none" | "defender" | "attacker";
    guards: number;
    guardsUntil: string | null;
    guardsLeft: number;
    guardHp: number;
    guardMaxHp: number;
    guardPrice: number;
    canHire: boolean;
  } | null;
};

function untilText(iso: string) {
  const s = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

/** Siege hours in the player's own time zone, one line per weekday. */
function scheduleLines() {
  return SIEGE.startHourMsk.map((h, day) => {
    const start = new Date(Date.UTC(2026, 0, 4 + day, h - SIEGE.mskOffsetHours)); // 4 Jan 2026 is a Sunday
    const end = new Date(start.getTime() + SIEGE.minutes * 60_000);
    const t = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `${SIEGE_DAYS[day]}: ${t(start)}–${t(end)}`;
  });
}

function Bar({ hp, max, color }: { hp: number; max: number; color: string }) {
  return (
    <div className="h-2 w-full rounded bg-zinc-800">
      <div className={`h-2 rounded ${color}`} style={{ width: `${(100 * hp) / max}%` }} />
    </div>
  );
}

export function CastlePanel({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const key = !c.inCity && !c.insideMine ? castleAt(c.x, c.y) : null;
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["castles"], queryFn: () => getJson<CastlesData>("/api/castle"), refetchInterval: 30_000, enabled: key !== null });
  const { sort: sortSpells } = useSpellOrder(c);
  if (!key) return null;
  const def = CASTLES[key];
  const d = data.data;
  const here = d?.here?.key === key ? d.here : null;
  const info = d?.castles.find((x) => x.key === key);
  const doAct = async (body: unknown) => {
    const ok = await act("/api/castle", body);
    queryClient.invalidateQueries({ queryKey: ["castles"] });
    return ok;
  };
  const attackSpells = sortSpells(c.spells).filter((k) => duelSpell(SPELLS[k]) && !["stun", "laststand", "mirror"].includes((SPELLS[k] as SpellDef).kind));
  const siegeOn = d?.siege.on === true;
  const target = here && here.guardsLeft > 0 ? "guard" : here && here.gateHp > 0 ? "gate" : "citadel";

  return (
    <div className="flex flex-col gap-3 rounded border border-stone-600 p-2 text-sm">
      <p className="font-bold text-stone-200">♜ {def.name}</p>
      <p className="text-zinc-400">
        <span>Level {def.level}</span> · the clan that holds it gets <span className="text-amber-300">+{def.level} luck</span> for every member: a bigger chance of success in
        crafts and gathering.
      </p>
      {info && (
        <p>
          Held by:{" "}
          {info.owner ? (
            <span className={info.owner.mine ? "text-emerald-300" : "text-zinc-200"}>
              <ClanTag tag={info.owner.tag} />
              {info.owner.name}
              {info.owner.mine && " (your clan)"}
            </span>
          ) : (
            <span className="text-zinc-500">nobody yet</span>
          )}
        </p>
      )}

      {info?.owner && here && (
        <div className="flex flex-col gap-1">
          <p>
            <span className="font-bold">Guards: </span>
            <span>{`${here.guards} of ${GUARDS.max}`}</span>
            {here.guardsUntil && <span className="text-zinc-500">{` · paid until ${new Date(here.guardsUntil).toLocaleDateString([], { day: "numeric", month: "short" })}`}</span>}
          </p>
          <p className="text-xs text-zinc-500">
            In a siege the guards stand at the gate: attackers must beat every one of them before they can touch the gate. Stronger castles have stronger
            guards.
          </p>
          {here.canHire && !siegeOn && (
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => doAct({ action: "hire" })} disabled={busy || here.guards >= GUARDS.max} tone="gold" className="px-3 py-1">
                <span>{`Hire a guard (${here.guardPrice.toLocaleString("en")} gold from the treasury)`}</span>
              </Btn>
              {here.guards > 0 && (
                <Btn onClick={() => doAct({ action: "extend" })} disabled={busy} className="px-3 py-1">
                  <span>{`Pay for another week (${(here.guardPrice * here.guards).toLocaleString("en")} gold)`}</span>
                </Btn>
              )}
            </div>
          )}
        </div>
      )}

      <Divider />
      <div>
        <p className="font-bold">Siege</p>
        {d &&
          (d.siege.on ? (
            <p className="text-red-300">⚔ The siege is on! It ends in {untilText(d.siege.endsAt)}.</p>
          ) : (
            <p className="text-zinc-400">
              Next siege in {untilText(d.siege.startsAt)}{" "}
              <span className="text-zinc-500">({new Date(d.siege.startsAt).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })} your time)</span>
            </p>
          ))}
        <p className="text-xs text-zinc-500">
          One hour a day, all castles at once. Clans break the gate first, then the citadel ({(def.level * SIEGE.hpPerLevel).toLocaleString("en")} health each);
          archers on the walls shoot back. The clan whose hero breaks the citadel takes the castle. Defenders mend the walls: +{SIEGE.repairHp} for{" "}
          {SIEGE.repairGold} gold. Every siege starts with whole walls. Heroes storm from level {SIEGE.minLevel}.
        </p>
        <details className="mt-1">
          <summary className="cursor-pointer text-sky-400">Siege times (your time)</summary>
          {scheduleLines().map((l) => (
            <p key={l} className="text-xs text-zinc-500">
              {l}
            </p>
          ))}
        </details>
      </div>

      {siegeOn && here && (
        <>
          <Divider />
          <div className="flex flex-col gap-1">
            {here.guardsLeft > 0 && (
              <>
                <p className="text-xs text-zinc-400">
                  <span>{`Guards at the gate: ${here.guardsLeft}`}</span> · <span>{`the first one ${here.guardHp} / ${here.guardMaxHp}`}</span>
                </p>
                <Bar hp={here.guardHp} max={here.guardMaxHp} color="bg-sky-600" />
              </>
            )}
            <p className="text-xs text-zinc-400">
              Gate {here.gateHp} / {here.maxHp}
            </p>
            <Bar hp={here.gateHp} max={here.maxHp} color="bg-amber-600" />
            <p className="text-xs text-zinc-400">
              Citadel {here.citadelHp} / {here.maxHp}
            </p>
            <Bar hp={here.citadelHp} max={here.maxHp} color="bg-red-600" />
            {here.role === "none" && <p className="text-zinc-500">Only clans fight over castles. Join or found a clan in a Guild Hall.</p>}
            {here.role === "attacker" &&
              (c.level < SIEGE.minLevel ? (
                <p className="text-zinc-500">Heroes storm castles from level {SIEGE.minLevel}.</p>
              ) : (
                <>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Btn onClick={() => doAct({ action: "storm" })} disabled={busy || c.hp <= 1} tone="danger" className="px-3 py-1">
                      {target === "guard" ? "Fight the guard" : `Storm the ${target}`}
                    </Btn>
                    {attackSpells.map((k) => {
                      const s: SpellDef = SPELLS[k];
                      const pay = paysStamina(s) ? c.stamina : c.mana;
                      return (
                        <Btn key={k} onClick={() => doAct({ action: "storm", spell: k })} disabled={busy || pay < s.cost} className="px-2 py-1 text-xs">
                          {s.name}
                        </Btn>
                      );
                    })}
                  </div>
                  <p className="text-xs text-zinc-500">
                    Health {c.hp}/{c.maxHp} · mana {c.mana} · stamina {c.stamina}
                  </p>
                </>
              ))}
            {here.role === "defender" && (
              <Btn
                onClick={() => doAct({ action: "repair" })}
                disabled={busy || c.gold < SIEGE.repairGold || (here.gateHp >= here.maxHp && here.citadelHp >= here.maxHp)}
                tone="gold"
                className="mt-1 px-3 py-1"
              >
                Mend the walls ({SIEGE.repairGold} gold)
              </Btn>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** Castles a clan holds, for the clan page. */
export function ClanCastles({ data }: { data: CastlesData | undefined }) {
  if (!data) return null;
  const mine = data.castles.filter((k) => k.owner?.mine);
  return (
    <div>
      <p className="font-bold">Castles</p>
      {mine.length ? (
        <>
          {mine.map((k) => (
            <p key={k.key}>
              ♜ {k.name} <span className="text-zinc-500">· +{k.luck} luck</span>
            </p>
          ))}
          <p className="text-xs text-zinc-500">Your luck from castles: +{data.myLuck} to the chance of crafts and gathering.</p>
        </>
      ) : (
        <p className="text-zinc-500">Your clan holds no castle. Take one in a siege: see the World map.</p>
      )}
    </div>
  );
}

/** On the Teleport screen: the castles your clan holds, one step away. */
export function CastleRoads({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const { data } = useQuery({ queryKey: ["castles"], queryFn: () => getJson<CastlesData>("/api/castle") });
  const ours = data?.castles.filter((k) => k.owner?.mine) ?? [];
  if (ours.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-bold">Your clan&apos;s castles</h2>
      <p className="text-sm text-zinc-500">{CASTLE_TRAVEL_STAMINA} stamina to the castle walls.</p>
      <Menu>
        {ours.map((k) => (
          <Act
            key={k.key}
            onClick={() => act("/api/world/teleport", { castle: k.key })}
            disabled={busy || c.stamina < CASTLE_TRAVEL_STAMINA || !!c.insideMine}
          >
            » 🏰 {k.name}{" "}
            <span className="text-zinc-500">
              [{formatCoords(k.x, k.y)}] · level {k.level}
            </span>
          </Act>
        ))}
      </Menu>
    </div>
  );
}
