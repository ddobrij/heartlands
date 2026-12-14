"use client";

// What's ahead: the roadmap, places that open later, the class tree,
// raid bosses and the top heroes. All of it is visible from day one.

import { HeroLink } from "./hero-page";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { CLASSES, CLASS_RULES, LANDMARKS, RAID_BOSSES, STAGES } from "@/content/ahead";
import { CITIES } from "@/content/world";
import { CASTLES } from "@/content/castles";
import { formatCoords } from "@/server/game/world";
import { getJson } from "./lib/api";
import { ClanTag } from "./ui";

type Tab = "roadmap" | "places" | "classes" | "bosses" | "top";
const TABS: [Tab, string][] = [
  ["roadmap", "Roadmap"],
  ["places", "Places"],
  ["classes", "Classes"],
  ["bosses", "Bosses"],
  ["top", "Top heroes"],
];

export function Ahead({ back }: { back: ReactNode }) {
  const [tab, setTab] = useState<Tab>("roadmap");
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">What&apos;s ahead</h2>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={key === tab ? "font-bold text-amber-300" : "text-sky-400 hover:underline"}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "roadmap" && <Roadmap />}
      {tab === "places" && <Places />}
      {tab === "classes" && <Classes />}
      {tab === "bosses" && <Bosses />}
      {tab === "top" && <Top />}
      {back}
    </div>
  );
}

function Roadmap() {
  return (
    <div className="flex flex-col gap-3">
      {STAGES.map((s) => (
        <div key={s.stage} className={s.now ? "rounded border border-emerald-700 px-3 py-2" : "rounded border border-zinc-800 px-3 py-2"}>
          <p className={s.now ? "font-bold text-emerald-300" : "font-bold text-zinc-200"}>
            Stage {s.stage}. {s.title}
          </p>
          {s.items.map((item) => (
            <p key={item} className="text-sm text-zinc-400">
              • {item}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}

function Places() {
  const sorted = [...LANDMARKS].sort((a, b) => a.stage - b.stage || Math.max(Math.abs(a.x), Math.abs(a.y)) - Math.max(Math.abs(b.x), Math.abs(b.y)));
  return (
    <div className="flex flex-col gap-2">
      {sorted.map((l) => (
        <p key={l.name}>
          <span className="text-violet-300">✦ {l.name}</span> <span className="text-zinc-500">[{formatCoords(l.x, l.y)}] · stage {l.stage}</span>
          <br />
          <span className="text-sm text-zinc-400">{l.description}</span>
        </p>
      ))}
      <p className="font-bold">Castles (open: sieges one hour a day)</p>
      {Object.values(CASTLES).map((c) => (
        <p key={c.name} className="text-zinc-400">
          ♜ {c.name} <span className="text-zinc-500">{`[${formatCoords(c.x, c.y)}] · luck +${c.level}`}</span>
        </p>
      ))}
      <p className="font-bold">Cities (open: buy their maps at the Cartographer)</p>
      {CITIES.map((c) => (
        <p key={c.name} className="text-zinc-400">
          ■ {c.name} <span className="text-zinc-500">[{formatCoords(c.x, c.y)}]</span>
        </p>
      ))}
    </div>
  );
}

function Classes() {
  return (
    <div className="flex flex-col gap-3">
      {CLASS_RULES.map((r) => (
        <p key={r} className="text-sm text-zinc-400">
          {r}
        </p>
      ))}
      <p className="text-zinc-300">Commoner</p>
      {CLASSES.map((c) => (
        <div key={c.name} className="border-l-2 border-zinc-700 pl-3">
          <p>
            <span className="font-bold text-amber-200">{c.name}</span> <span className="text-sm text-zinc-500">{c.bonus}</span>
          </p>
          {c.masteries.map((m) => (
            <p key={m.name} className="pl-3 text-sm">
              └ <span className="text-violet-300">{m.name}</span> <span className="text-zinc-500">{m.bonus}</span>
            </p>
          ))}
        </div>
      ))}
      <p className="text-xs text-zinc-500">Classes open in stage 3.</p>
    </div>
  );
}

function Bosses() {
  return (
    <div className="flex flex-col gap-2">
      {RAID_BOSSES.map((b) => (
        <p key={b.name}>
          <span className="font-bold text-rose-300">{b.name}</span> <span className="text-rose-400">[{b.hp.toLocaleString("en")}]</span>
          <br />
          <span className="text-sm text-zinc-400">
            {b.where} · comes back in {b.respawn} · stage {b.stage}
          </span>
        </p>
      ))}
      <p className="text-xs text-zinc-500">A raid boss always drops a unique artifact. Heroes can fight it together.</p>
    </div>
  );
}

export function Top({ onOpen }: { onOpen?: (name: string) => void }) {
  const top = useQuery({ queryKey: ["top"], queryFn: () => getJson<{ top: { name: string; level: number; xp: number; tag?: string | null }[] }>("/api/top") });
  if (top.isPending) return <p className="text-zinc-500">Loading…</p>;
  if (top.isError) return <p className="text-red-400">{top.error.message}</p>;
  return (
    <div className="flex flex-col gap-1">
      {top.data.top.map((h, i) => (
        <p key={h.name}>
          <span className="inline-block w-7 text-zinc-500">{i + 1}.</span>
          <ClanTag tag={h.tag} />
          {onOpen ? <HeroLink name={h.name} onOpen={onOpen} /> : h.name} <span className="text-zinc-500">
            level {h.level} · {h.xp.toLocaleString("en")} xp
          </span>
        </p>
      ))}
    </div>
  );
}
