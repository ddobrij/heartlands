"use client";

// Another hero's page: stats, worn gear, crafts; write a letter or send a parcel.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CharacterView } from "@/server/game/character-view";
import { getJson, postJson } from "./lib/api";
import { ParcelForm } from "./city";
import { Field } from "./talk";
import { Act, Btn, ClanTag, Divider, Menu, Section, Smileys } from "./ui";

type Hero = {
  name: string;
  level: number;
  title: string;
  alignment: string;
  clan: { tag: string; name: string } | null;
  online: boolean;
  stats: Record<"health" | "mana" | "strength" | "agility" | "attack" | "defense" | "knowledge" | "energy", number>;
  arena: { rating: number };
  crafts: Record<"smithing" | "tailoring" | "carpentry" | "alchemy" | "jewelcraft" | "enchanting", number>;
  gear: { kind: string; name: string; title: string | null; power: number; grade: number; level: number }[];
  artifacts: string[];
};

const ALIGN: Record<string, string> = { LIGHT: "Light", NEUTRAL: "Neutral", DARK: "Dark" };

const STAT_LABEL: Record<keyof Hero["stats"], string> = {
  health: "Health",
  mana: "Mana",
  strength: "Strength",
  agility: "Agility",
  attack: "Attack",
  defense: "Defense",
  knowledge: "Knowledge",
  energy: "Energy",
};
const CRAFT_LABEL: Record<keyof Hero["crafts"], string> = {
  smithing: "Smithing",
  tailoring: "Tailoring",
  carpentry: "Carpentry",
  alchemy: "Alchemy",
  jewelcraft: "Jewelcraft",
  enchanting: "Enchanting",
};

/** Skills rated besides the crafts: gathering and the wild. */
const SKILL_LABEL = {
  prospecting: "Prospecting",
  mining: "Mining",
  delving: "Delving",
  herbalism: "Herbalism",
  woodcutting: "Woodcutting",
  fishing: "Fishing",
  hunting: "Hunting",
  taming: "Taming",
  ripper: "Ripper",
  treasure: "Treasure hunting",
} as const;
type RatedSkill = keyof Hero["crafts"] | keyof typeof SKILL_LABEL;

/** A hero's name you can tap to open their page. */
export function HeroLink({ name, onOpen }: { name: string; onOpen: (name: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(name)} className="text-sky-300 hover:underline">
      {name}
    </button>
  );
}

export function HeroPage({ name, c, onBack }: { name: string; c: CharacterView; onBack: () => void }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["hero", name], queryFn: () => getJson<{ hero: Hero }>(`/api/hero?name=${encodeURIComponent(name)}`) });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const [letter, setLetter] = useState("");
  const [tab, setTab] = useState<"none" | "letter" | "parcel">("none");

  async function act(url: string, body?: unknown): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setNote(null);
    try {
      const data = await postJson<{ character?: CharacterView; log?: string[] }>(url, body);
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
      setNote({ text: data.log?.join(" ") || "Sent.", error: false });
      return true;
    } catch (err) {
      setNote({ text: err instanceof Error ? err.message : String(err), error: true });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const messages = note && <p className={note.error ? "text-red-400" : "text-amber-300"}>{note.text}</p>;
  const back = (
    <Menu>
      {/* Only back to the list: the screen below already has «Back» and «To the game». */}
      <Act home={false} onClick={onBack}>
        « Back to the list
      </Act>
    </Menu>
  );
  if (q.isPending) return <p className="text-zinc-500">Loading…</p>;
  if (q.isError)
    return (
      <>
        <p className="text-red-400">{q.error.message}</p>
        {back}
      </>
    );
  const h = q.data.hero;
  const me = h.name === c.name;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">
        <ClanTag tag={h.clan?.tag} />
        {h.name} <span className="font-normal text-zinc-500">level {h.level}</span>{" "}
        <span className={h.online ? "text-xs text-emerald-400" : "text-xs text-zinc-600"}>{h.online ? "● online" : "○ away"}</span>
      </h2>
      <p className="text-zinc-400">
        {h.title} · {ALIGN[h.alignment] ?? h.alignment} · arena rating {h.arena.rating}
      </p>
      {h.clan && (
        <p className="-mt-2 text-zinc-400">
          <span>Clan:</span>{" "}
          <span data-notr className="text-zinc-200">
            {h.clan.name}
          </span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-4 text-sm">
        {(Object.keys(STAT_LABEL) as (keyof Hero["stats"])[]).map((k) => (
          <p key={k}>
            <span className="text-zinc-500">{STAT_LABEL[k]}:</span> {h.stats[k]}
          </p>
        ))}
      </div>
      <div className="text-sm">
        <p className="font-bold">Gear</p>
        {h.gear.length === 0 && h.artifacts.length === 0 && <p className="text-zinc-500">Wears nothing.</p>}
        {h.gear.map((g, i) => (
          <p key={i}>
            {g.title && <span className="text-amber-200">«{g.title}» </span>}
            {g.name}
            {g.grade > 0 && ` +${g.grade}`} <span className="text-zinc-500">{`power ${g.power} · level ${g.level}`}</span>
          </p>
        ))}
        {h.artifacts.length > 0 && <p className="text-violet-300">{`Artifacts: ${h.artifacts.join(", ")}`}</p>}
      </div>
      <p className="text-sm text-zinc-400">
        {(Object.keys(CRAFT_LABEL) as (keyof Hero["crafts"])[]).map((k, i) => (
          <span key={k}>
            {i > 0 && " · "}
            {CRAFT_LABEL[k]} {h.crafts[k]}
          </span>
        ))}
      </p>
      {!me && (
        <>
          <Divider />
          <div className="grid grid-cols-2 gap-2" role="tablist">
            {(
              [
                ["letter", "✉", "Write a letter"],
                ["parcel", "📦", "Send a parcel or gold"],
              ] as const
            ).map(([k, icon, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(tab === k ? "none" : k)}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-center text-sm ${
                  tab === k ? "border-sky-400 bg-sky-900/60 font-bold text-sky-50 shadow-[0_0_10px_rgba(56,189,248,0.25)]" : "border-sky-900 bg-zinc-900/50 text-sky-200 hover:border-sky-600"
                }`}
              >
                <span aria-hidden className="text-xl leading-none">
                  {icon}
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>
          {tab === "letter" && (
            <Section icon="✉" title="Write a letter">
              <Field value={letter} onChange={setLetter} placeholder={`A letter to ${h.name}`} max={500} rows={3} />
              <div className="flex items-center justify-between gap-2">
                <Smileys onPick={(e) => setLetter((t) => (t + e).slice(0, 500))} />
                <span className="text-xs text-zinc-600 tabular-nums">{letter.length}/500</span>
              </div>
              <Btn
                onClick={async () => {
                  if (await act("/api/mail", { to: h.name, text: letter })) setLetter("");
                }}
                disabled={busy || !letter.trim()}
                tone="go"
                className="w-full py-2.5"
              >
                <span aria-hidden>📨</span> <span>Send the letter</span>
              </Btn>
            </Section>
          )}
          {tab === "parcel" && <ParcelForm c={c} busy={busy} act={act} messages={null} fixedTo={h.name} />}
        </>
      )}
      {messages}
      {back}
    </div>
  );
}

type Ratings = {
  crafts: { skill: RatedSkill; top: { name: string; level: number; value: number }[] }[];
  classes: { title: string; heroes: number; best: number; mastery: boolean; top: { name: string; level: number }[] }[];
  leaders: { title: string; name: string; level: number }[];
};

/** Ratings in Info: the best crafters of each craft and the class paths. */
export function RatingsPage({ onOpen }: { onOpen: (name: string) => void }) {
  const q = useQuery({ queryKey: ["ratings"], queryFn: () => getJson<Ratings>("/api/ratings") });
  const [tab, setTab] = useState<"crafts" | "gather" | "classes">("crafts");
  const [craft, setCraft] = useState<RatedSkill>("smithing");
  const [openClass, setOpenClass] = useState<string | null>(null);
  if (q.isPending) return <p className="text-zinc-500">Loading…</p>;
  if (q.isError) return <p className="text-red-400">{q.error.message}</p>;
  const tabBtn = (k: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(k)} className={k === tab ? "font-bold text-amber-300 underline" : "text-sky-400 hover:underline"}>
      {label}
    </button>
  );
  const rows = q.data.crafts.find((x) => x.skill === craft)?.top ?? [];
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-bold">Ratings</h2>
      <p className="flex gap-3">
        <span onClick={() => setCraft("smithing")}>{tabBtn("crafts", "Crafters")}</span>
        <span onClick={() => setCraft("prospecting")}>{tabBtn("gather", "Gathering and the wild")}</span>
        {tabBtn("classes", "Classes")}
      </p>
      {(tab === "crafts" || tab === "gather") && (
        <>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {(Object.entries(tab === "crafts" ? CRAFT_LABEL : SKILL_LABEL) as [RatedSkill, string][]).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCraft(k)}
                className={k === craft ? "font-bold text-amber-300 underline" : "text-sky-400 hover:underline"}
              >
                {label}
              </button>
            ))}
          </p>
          {rows.map((r, i) => (
            <p key={r.name}>
              <span className="inline-block w-7 text-zinc-500">{i + 1}.</span>
              <HeroLink name={r.name} onOpen={onOpen} /> <span className="text-amber-200">{r.value}</span>{" "}
              <span className="text-zinc-500">{`· level ${r.level}`}</span>
            </p>
          ))}
        </>
      )}
      {tab === "classes" && (
        <>
          <p className="text-sm text-zinc-500">Tap a class to see its heroes, tap a hero to see their gear.</p>
          {q.data.classes.map((k) => {
            const open = openClass === k.title;
            return (
              <div key={k.title} className={open ? "rounded-lg border border-sky-900 bg-zinc-900/50 px-2 py-1.5" : ""}>
                <button type="button" aria-expanded={open} onClick={() => setOpenClass(open ? null : k.title)} className="text-left hover:underline">
                  <span aria-hidden className="inline-block w-4 text-zinc-500">
                    {open ? "▾" : "▸"}
                  </span>
                  <span className={k.mastery ? "text-violet-300" : "text-sky-300"}>{k.title}</span>{" "}
                  <span className="text-zinc-500">{`Heroes: ${k.heroes} · best level ${k.best}`}</span>
                </button>
                {open && (
                  <div className="mt-1 flex flex-col gap-0.5 pl-4">
                    {k.top.map((r, i) => (
                      <p key={r.name}>
                        <span className="inline-block w-7 text-zinc-500">{i + 1}.</span>
                        <HeroLink name={r.name} onOpen={onOpen} /> <span className="text-zinc-500">{`level ${r.level}`}</span>
                      </p>
                    ))}
                    {k.heroes > k.top.length && <p className="text-zinc-500">{`…and ${k.heroes - k.top.length} more`}</p>}
                  </div>
                )}
              </div>
            );
          })}
          {q.data.leaders.length > 0 && (
            <>
              <p className="mt-2 font-bold">Leaders of each path</p>
              {q.data.leaders.map((l) => (
                <p key={l.title}>
                  {l.title}: <HeroLink name={l.name} onOpen={onOpen} /> <span className="text-zinc-500">{`level ${l.level}`}</span>
                </p>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
