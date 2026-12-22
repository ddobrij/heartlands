"use client";

// The tavern: three drinks on the bar, and the talk at the tables.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CITY, DRINKS, type DrinkKey } from "@/content/city";
import type { CharacterView } from "@/server/game/character-view";
import { buildingName, cityOf } from "@/server/game/world";
import { useChat, type ChatData, type Props } from "./city";
import { markChatSeen } from "./chat-seen";
import { ScrollDown } from "./scroll-down";
import { when } from "./talk";
import { Cup } from "./tavern-art";
import { ClanTag, Icon, Smileys } from "./ui";

const POWER = {
  hp: { label: "Life", text: "text-red-300", bar: "bg-red-500", of: (c: CharacterView) => [c.hp, c.maxHp] },
  stamina: { label: "Stamina", text: "text-lime-300", bar: "bg-lime-500", of: (c: CharacterView) => [c.stamina, c.maxStamina] },
  mana: { label: "Mana", text: "text-sky-300", bar: "bg-sky-500", of: (c: CharacterView) => [c.mana, c.maxMana] },
} as const;

const PLANK = { background: "linear-gradient(#8a5a30, #5d3a1c)" };

function Heading({ title, note }: { title: string; note?: string }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 font-bold text-amber-300">
        <span>{title}</span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-amber-700/70 to-transparent" />
      </h3>
      {note && <p className="text-xs text-zinc-500">{note}</p>}
    </div>
  );
}

function Gold({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
      <Icon name="two-coins" size="1em" />
      {n}
    </span>
  );
}

/** Lines one hero said in a row sit together under one name. */
export function bySpeaker(messages: ChatData["messages"]) {
  const groups: ChatData["messages"][] = [];
  for (const m of messages) {
    const last = groups.at(-1);
    if (last?.[0].name === m.name) last.push(m);
    else groups.push([m]);
  }
  return groups;
}

/** A hero's own colour for the round token beside their words. */
export const hueOf = (name: string) => ([...name].reduce((h, ch) => (h * 31 + ch.codePointAt(0)!) % 9973, 7) * 137) % 360;

/** The talk at the tables: in the tavern itself, and to read from anywhere in Info. */
export function TavernTalk({ c, busy, act, messages, onSay, here = false }: Props & { onSay?: () => void; /** Standing in the tavern: one can always speak. */ here?: boolean }) {
  const { chat, text, setText, say } = useChat("tavern", act);
  /** An answer shows only after something was said here. */
  const [said, setSaid] = useState(false);
  /** The line being answered. */
  const [reply, setReply] = useState<ChatData["messages"][number] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const newest = chat.data?.messages[0]?.at;
  // Reading the talk puts out the yellow mark in Info.
  useEffect(() => {
    if (newest) markChatSeen("tavern", c.name, new Date(newest).getTime());
  }, [c.name, newest]);
  const mute = !here && chat.data?.canSpeak === false;

  const answer = (m: ChatData["messages"][number]) => {
    setReply(m);
    input.current?.focus({ preventScroll: true });
    input.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const speak = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setSaid(true);
    onSay?.();
    if (await say(reply?.id)) setReply(null);
  };

  return (
    <section className="flex flex-col gap-3">
      <Heading title={here ? "At the tables" : "Tavern chat"} note={mute ? undefined : "Everyone in every tavern hears you."} />
      {mute ? (
        <p className="rounded-xl border border-amber-900/60 bg-amber-950/25 p-2.5 text-sm text-zinc-400">You can read from here. To speak, come to The Copper Kettle [1N / 2E].</p>
      ) : (
        <form onSubmit={speak} className="flex flex-col gap-2 rounded-xl border border-amber-900/60 bg-amber-950/25 p-2.5">
          {reply && (
            <div className="flex items-center gap-2 rounded-lg border-l-4 border-amber-500 bg-zinc-950/60 py-1 pl-2 text-sm">
              <p className="min-w-0 flex-1 truncate">
                <span className="text-zinc-400">Reply to</span>{" "}
                <span data-notr className="font-bold text-sky-400">
                  {reply.name}
                </span>
                <span data-notr className="text-zinc-400">
                  : {reply.text}
                </span>
              </p>
              <button type="button" onClick={() => setReply(null)} aria-label="Cancel" title="Cancel" className="shrink-0 px-3 py-1 text-zinc-400 hover:text-zinc-100">
                ✕
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={input}
              value={text}
              maxLength={CITY.chatLength}
              placeholder="Say something"
              onChange={(e) => setText(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-amber-900/70 bg-zinc-950 px-3 py-2 text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
            />
            <button type="submit" disabled={busy || !text.trim()} className="rounded-lg border border-amber-500 bg-amber-950 px-3 font-bold text-amber-200 active:scale-95 disabled:opacity-40">
              Say
            </button>
          </div>
          <Smileys onPick={(e) => setText((t) => (t + e).slice(0, CITY.chatLength))} />
        </form>
      )}
      {said && messages}
      {chat.error && <p className="text-red-400">{chat.error.message}</p>}
      {chat.data?.messages.length === 0 && <p className="text-zinc-500">Quiet here. Say hello!</p>}
      <div className="flex flex-col gap-3">
        {bySpeaker(chat.data?.messages ?? []).map((group) => {
          const { id, name, level, tag } = group[0];
          const mine = name === c.name;
          return (
            <div key={id} className={`flex items-start gap-2 ${mine ? "flex-row-reverse" : ""}`}>
              <span
                aria-hidden
                data-notr
                className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-[#8a5a30] font-bold"
                style={{ background: `hsl(${hueOf(name)} 38% 32%)`, color: "#fff" }}
              >
                {[...name][0]?.toUpperCase()}
              </span>
              <div className={`flex min-w-0 flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                <p className="max-w-full text-sm break-words">
                  <ClanTag tag={tag} />
                  <span data-notr className={`font-bold ${mine ? "text-amber-300" : "text-sky-400"}`}>
                    {name}
                  </span>
                  <span className="text-zinc-500">[{level}]</span>
                </p>
                {group.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-full rounded-xl border px-3 py-1.5 break-words ${
                      mine
                        ? "rounded-tr-sm border-amber-700/60 bg-amber-950/60"
                        : `rounded-tl-sm bg-zinc-900/60 ${m.replyTo?.name === c.name ? "border-yellow-400/80" : "border-zinc-700/70"}`
                    }`}
                  >
                    {m.replyTo && (
                      <p data-notr className="mb-1 truncate border-l-2 border-amber-500 pl-2 text-xs text-zinc-400">
                        <span className={`font-bold ${m.replyTo.name === c.name ? "text-amber-300" : "text-sky-400"}`}>{m.replyTo.name}</span>: {m.replyTo.text}
                      </p>
                    )}
                    <span className="text-zinc-200">{m.text}</span> <span className="ml-1 text-[11px] whitespace-nowrap text-zinc-500">{when(m.at)}</span>
                    {!mine && !mute && (
                      <button type="button" onClick={() => answer(m)} className="ml-2 py-1 text-xs whitespace-nowrap text-amber-400 hover:text-amber-200">
                        Reply
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <ScrollDown both />
    </section>
  );
}

export function Tavern({ c, busy, act, messages }: Props) {
  /** The last answer came from the bar (the tables show their own). */
  const [bar, setBar] = useState(true);

  return (
    <div className="flex flex-col gap-5">
      <header className="overflow-hidden rounded-xl border border-amber-800/60 bg-gradient-to-b from-amber-950/70 to-zinc-950/30">
        <div className="flex flex-col gap-1.5 p-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold text-amber-200">{buildingName("tavern", cityOf(c))}</h2>
            <span title="Your gold">
              <Gold n={c.gold} />
            </span>
          </div>
          <p className="text-sm text-zinc-300 italic">The fire crackles, mugs clink, and someone by the wall hums an old song.</p>
        </div>
      </header>

      <section className="flex flex-col gap-2">
        <Heading title="At the bar" note="Tap a drink and the barkeeper pours it at once." />
        <div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(DRINKS) as DrinkKey[]).map((k) => {
              const d = DRINKS[k];
              const p = POWER[d.restores];
              const [now, max] = p.of(c);
              return (
                <button
                  key={k}
                  type="button"
                  disabled={busy || c.gold < d.price}
                  onClick={() => {
                    setBar(true);
                    void act("/api/tavern", { drink: k });
                  }}
                  className="flex flex-col items-center gap-0.5 rounded-t-xl border border-amber-900/60 bg-amber-950/25 px-1 pt-2 pb-2 text-center text-xs transition hover:border-amber-600 active:scale-[0.97] active:bg-amber-950/70 disabled:opacity-45"
                >
                  <Cup drink={k} className="size-16" />
                  <span className="flex min-h-8 items-center text-[13px] leading-tight font-bold text-zinc-100">{d.name}</span>
                  <span className={`text-base leading-tight font-bold ${p.text}`}>+{d.amount}</span>
                  <span className={p.text}>{p.label}</span>
                  <Gold n={d.price} />
                  <span className="mt-1 h-1 w-4/5 overflow-hidden rounded-full bg-zinc-800">
                    <span className={`block h-full rounded-full ${p.bar}`} style={{ width: `${Math.min(100, (now / Math.max(1, max)) * 100)}%` }} />
                  </span>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {now}/{max}
                  </span>
                </button>
              );
            })}
          </div>
          <div aria-hidden className="h-2.5 rounded-b" style={PLANK} />
        </div>
        {bar && messages}
      </section>

      <TavernTalk c={c} busy={busy} act={act} messages={!bar && messages} onSay={() => setBar(false)} here />
    </div>
  );
}
