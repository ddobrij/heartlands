"use client";

// The Guild Hall: a board with today's three notices, the task in hand, and founding a clan
// (the look is in workshop.tsx, the picture and the banner in town-art.tsx).

import { useState, type CSSProperties, type ReactNode } from "react";
import { CLAN } from "@/content/clans";
import { guildDay, guildTasks, taskText, type GuildTask } from "@/content/guild";
import { itemIcon, monsterIcon } from "@/content/icons";
import { ITEMS } from "@/content/items";
import { MONSTERS } from "@/content/monsters";
import { CITY_DEFS, isCityKey } from "@/content/world";
import type { CharacterView } from "@/server/game/character-view";
import { cityOf } from "@/server/game/world";
import type { Props } from "./city";
import { useClan } from "./clan";
import { INK, Parchment } from "./map-art";
import { ClanBanner, GuildScene } from "./town-art";
import { ClanTag, Icon } from "./ui";
import { Bench, Coins, Do, Heading, Part, Small, WordBox, Workshop, useAnswer } from "./workshop";

const HAND = { fontFamily: "Georgia, 'Noto Serif', 'Times New Roman', serif" };
const WAX = "#a3261b";
const BOARD: CSSProperties = {
  backgroundImage: "repeating-linear-gradient(90deg, transparent 0 58px, rgb(0 0 0 / 0.35) 58px 60px), repeating-linear-gradient(91deg, rgb(255 220 160 / 0.05) 0 2px, transparent 2px 7px), linear-gradient(#77502c, #53351b)",
  border: "5px solid #3f2713",
  boxShadow: "inset 0 0 18px rgb(0 0 0 / 0.55), 0 2px 6px rgb(0 0 0 / 0.35)",
};
/** Each notice hangs a little askew. */
const TILT = ["-rotate-[0.7deg]", "rotate-[0.6deg]", "-rotate-[0.4deg]"];

const num = (n: number) => n.toLocaleString("en");
const pictureOf = (t: GuildTask) => (t.kind === "hunt" ? monsterIcon(t.monster!) : itemIcon(t.item!).name);
const inBag = (c: CharacterView, item?: string) => c.items.find((i) => i.key === item)?.quantity ?? 0;

type Here = (at: string) => ReactNode;

export function GuildHall({ c, busy, act, messages }: Props) {
  const { setAt, here } = useAnswer(busy, messages);
  /** A task was just taken: the screen slides up to it. */
  const [took, setTook] = useState(false);
  const city = cityOf(c);
  if (!isCityKey(city)) return null;
  const now = new Date();
  const tasks = guildTasks(city, guildDay(now));
  const current = c.guildTask;
  const done = tasks.filter((t) => c.guildDone.includes(t.id)).length;
  const left = 24 * 60 - (now.getUTCHours() * 60 + now.getUTCMinutes());
  const send = (at: string, body: Record<string, unknown>) => {
    setAt(at);
    return act("/api/guild", body);
  };

  return (
    <Workshop
      master="guild"
      name={`Guild Hall of ${CITY_DEFS[city].name}`}
      words="Banners stir under the beams, the clerk dips a quill. There is always work for a brave hand."
      scene={<GuildScene />}
      skills={[
        ["Done today", `${done} / ${tasks.length}`],
        ["New tasks in", `${Math.floor(left / 60)} h ${left % 60} min`],
      ]}
    >
      {current && <InHand t={current} fresh={took} here={current.city === city} c={c} busy={busy} send={send} />}
      {here("task")}

      <section className="flex flex-col gap-3">
        <Heading title="Notice board" note={current ? "One task at a time: finish yours, then take another." : "Take one task, do it and come back here for the reward."} />
        <div className="flex flex-col gap-4 rounded-md p-3 pt-4" style={BOARD}>
          {tasks.map((t, i) => (
            <Notice key={t.id} t={t} tilt={TILT[i % TILT.length]} c={c} state={c.guildDone.includes(t.id) ? "done" : current?.id === t.id ? "mine" : current ? "wait" : "free"} busy={busy} onTake={() => {
                setTook(true);
                void send("task", { action: "take", index: i });
              }} />
          ))}
        </div>
      </section>

      <ClanDesk c={c} busy={busy} act={act} setAt={setAt} here={here} />
    </Workshop>
  );
}

/** The task you are on: how far it is, the reward, and handing it in. */
function InHand({ t, fresh, here, c, busy, send }: Pick<Props, "c" | "busy"> & { t: NonNullable<CharacterView["guildTask"]>; fresh: boolean; /** Taken in this very hall. */ here: boolean; send: (at: string, body: Record<string, unknown>) => Promise<boolean> }) {
  const [sure, setSure] = useState(false);
  const have = Math.min(t.need, t.kind === "hunt" ? t.have : inBag(c, t.item));
  const ready = have >= t.need;
  return (
    <section className="flex flex-col gap-3">
      <Heading title="Your task" />
      <Bench awake={fresh}>
        <div className="flex items-center gap-3">
          <Icon name={pictureOf(t)} size="2.6rem" className={ready ? "text-emerald-400" : "text-amber-200"} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <p className="leading-tight font-bold text-zinc-100">{taskText(t)}</p>
            <div className="flex items-center gap-2">
              <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <span className={`block h-full rounded-full ${ready ? "bg-emerald-500" : "bg-amber-400"}`} style={{ width: `${(have / t.need) * 100}%` }} />
              </span>
              <span className="text-sm font-bold text-zinc-200 tabular-nums">
                {have} / {t.need}
              </span>
            </div>
          </div>
        </div>
        <p className={`text-sm ${ready ? "text-emerald-400" : "text-zinc-400"}`}>
          {ready ? "Done! The reward is waiting." : t.kind === "hunt" ? "Every kill is counted by itself." : "Bring them in your bag: the guild takes them when you hand in."}
        </p>
        <Part>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-200">
            <span>{`+${num(t.xp)} experience`}</span>
            <Coins gold={t.gold} />
            {t.prize && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name={itemIcon(t.prize).name} className={itemIcon(t.prize).tint} />
                <span>{ITEMS[t.prize].name}</span>
              </span>
            )}
          </div>
          {here ? (
            <Do disabled={busy || !ready} onClick={() => void send("task", { action: "hand_in" })}>
              Hand in
            </Do>
          ) : (
            <p className="text-sm text-amber-200">{`Hand it in at the Guild Hall of ${CITY_DEFS[t.city].name}.`}</p>
          )}
          {sure ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-zinc-300">Give the task up? What is done will be lost.</span>
              <span className="flex gap-2">
                <Small disabled={busy} onClick={() => void send("task", { action: "drop" })}>
                  Give it up
                </Small>
                <Small onClick={() => setSure(false)}>Keep it</Small>
              </span>
            </div>
          ) : (
            <button type="button" className="min-h-8 self-center px-3 text-sm text-zinc-400 hover:underline" onClick={() => setSure(true)}>
              Give up the task
            </button>
          )}
        </Part>
      </Bench>
    </section>
  );
}

/** One notice on the board. */
function Notice({ t, tilt, c, state, busy, onTake }: Pick<Props, "c" | "busy"> & { t: GuildTask; tilt: string; state: "free" | "mine" | "wait" | "done"; onTake: () => void }) {
  const about = t.kind === "hunt" ? `level ${MONSTERS[t.monster!].level}` : `you have ${num(inBag(c, t.item))}`;
  return (
    <div className={`relative ${tilt}`}>
      <Parchment edge={t.kind === "hunt" ? 0 : 1} className="px-4 pt-4 pb-3.5">
        <div className={state === "done" ? "opacity-45" : ""}>
          <div className="flex items-center gap-3">
            <span className="flex size-13 shrink-0 items-center justify-center rounded-full border-2 border-double" style={{ borderColor: "#8a6234", background: "rgb(138 98 52 / 0.14)" }}>
              <Icon name={pictureOf(t)} size="2rem" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-xs font-bold tracking-wider uppercase" style={{ color: WAX }}>
                {t.kind === "hunt" ? "Hunt" : "Delivery"}
              </span>
              <span className="leading-tight font-bold" style={HAND}>
                {taskText(t)}
              </span>
              <span className="text-xs" style={{ color: "#5f4222" }}>
                {about}
              </span>
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-dashed pt-2 text-sm font-bold" style={{ borderColor: "#8a6234" }}>
            <span>{`+${num(t.xp)} experience`}</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Icon name="two-coins" size="1em" />
              <span>{num(t.gold)}</span>
            </span>
            {t.prize && (
              <span className="inline-flex items-center gap-1" style={{ color: WAX }}>
                <Icon name={itemIcon(t.prize).name} size="1.1em" />
                <span>{ITEMS[t.prize].name}</span>
              </span>
            )}
          </div>
        </div>
        {state === "free" && (
          <button
            type="button"
            disabled={busy}
            onClick={onTake}
            className="mt-3 min-h-11 w-full rounded-md px-3 py-2 font-bold transition active:scale-[0.99] disabled:opacity-50"
            style={{ background: `linear-gradient(#b8352a, #8a1f16)`, color: "#fdf0d2", boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.25), 0 2px 3px rgb(60 30 5 / 0.45)" }}
          >
            Take this task
          </button>
        )}
        {state === "mine" && (
          <p className="mt-2.5 text-center text-sm font-bold" style={{ color: WAX }}>
            ✓ You are on this task
          </p>
        )}
        {state === "done" && (
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 rounded border-[3px] border-double px-3 py-0.5 text-xl font-bold tracking-widest whitespace-nowrap uppercase" style={{ color: WAX, borderColor: WAX }}>
            Task done
          </span>
        )}
      </Parchment>
      {/* The nail */}
      <span aria-hidden className="absolute top-0.5 left-1/2 size-3 -translate-x-1/2 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #dfe6ea, #7d8790 55%, ${INK})`, boxShadow: "0 2px 3px rgb(0 0 0 / 0.5)" }} />
    </div>
  );
}

/** Your clan's banner, or a new one with your own tag. */
function ClanDesk({ c, busy, act, setAt, here }: Omit<Props, "messages"> & { setAt: (at: string) => void; here: Here }) {
  const { data, refresh } = useClan();
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  if (!data.data) return null;
  const clan = data.data.clan;
  if (clan)
    return (
      <section className="flex flex-col gap-3">
        <Heading title="Your clan" />
        <Bench awake={false}>
          <div className="flex items-center gap-4">
            <ClanBanner tag={clan.tag} className="w-14" />
            <p className="flex min-w-0 flex-col gap-0.5">
              <span className="font-bold text-zinc-100">
                <ClanTag tag={clan.tag} />
                <span data-notr>{clan.name}</span>
              </span>
              <span className="text-sm text-zinc-400">Everything about it is in Info → Clan.</span>
            </p>
          </div>
          {here("clan")}
        </Bench>
      </section>
    );
  const terms: [boolean, string][] = [
    [c.level >= CLAN.foundLevel, `Level ${CLAN.foundLevel} or higher`],
    [c.gold >= CLAN.foundPrice, `${num(CLAN.foundPrice)} gold`],
  ];
  const can = terms.every(([ok]) => ok);
  return (
    <section className="flex flex-col gap-3">
      <Heading title="Found a clan" note="Raise your own banner and call heroes under it, as many as you like." />
      <Bench awake={false}>
        <div className="flex items-center gap-4">
          <ClanBanner tag={tag} className="w-16" />
          <div className="flex min-w-0 flex-col gap-1.5 text-sm">
            {terms.map(([ok, text]) => (
              <span key={text} className={`flex gap-2 ${ok ? "text-emerald-400" : "text-zinc-400"}`}>
                <span aria-hidden>{ok ? "✓" : "✕"}</span>
                <span>{text}</span>
              </span>
            ))}
            {can && (
              <span className="text-zinc-300">
                <span>Others will see:</span>{" "}
                <span data-notr className="font-bold">
                  <span className="text-emerald-400">[{tag || "TAG"}]</span> {c.name}
                </span>
              </span>
            )}
          </div>
        </div>
        {can && (
          <Part>
            <WordBox label="Name of the clan" value={name} max={CLAN.nameMax} onChange={setName} />
            <WordBox label={`Tag: ${CLAN.tagMin}–${CLAN.tagMax} English letters or digits`} value={tag} max={CLAN.tagMax} onChange={(v) => setTag(v.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
            <Do
              disabled={busy || name.trim().length < CLAN.nameMin || tag.length < CLAN.tagMin}
              onClick={async () => {
                setAt("clan");
                if (await act("/api/clan", { action: "found", name, tag })) {
                  setName("");
                  setTag("");
                }
                refresh();
              }}
            >
              <span className="inline-flex flex-wrap items-center justify-center gap-x-2.5">
                <span>Found the clan</span>
                <Coins gold={CLAN.foundPrice} />
              </span>
            </Do>
          </Part>
        )}
        {here("clan")}
      </Bench>
    </section>
  );
}

/** One line on the map screen while you are on a guild task. */
export function GuildLine({ c }: { c: CharacterView }) {
  const t = c.guildTask;
  if (!t) return null;
  const n = t.kind === "hunt" ? t.have : inBag(c, t.item);
  return (
    <p className="text-sm text-amber-300/80">
      📜 {taskText(t)}: {Math.min(n, t.need)}/{t.need}
    </p>
  );
}
