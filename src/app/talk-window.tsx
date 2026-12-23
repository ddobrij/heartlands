"use client";

// The window of a talk: what was said (newest at the bottom), answers with the answered line quoted, and the line to type. Shared by the house chat and the clan chat.

import { useRef, useState, type FormEvent } from "react";
import { CITY } from "@/content/city";
import type { ChatData } from "./city";
import { when } from "./talk";
import { bySpeaker, hueOf } from "./tavern";
import { ClanTag, Smileys } from "./ui";

type Line = ChatData["messages"][number];

const LOOK = {
  fire: {
    mine: "border-amber-700/60 bg-amber-950/70",
    quote: "border-amber-500",
    reply: "text-amber-400 hover:text-amber-200",
    key: "border-amber-500 bg-amber-950 text-amber-200",
    input: "border-amber-900/70 focus:border-amber-500",
  },
  clan: {
    mine: "border-sky-700/60 bg-sky-950/70",
    quote: "border-sky-500",
    reply: "text-sky-400 hover:text-sky-200",
    key: "border-sky-500 bg-sky-950 text-sky-200",
    input: "border-sky-900/70 focus:border-sky-500",
  },
} as const;

/** A hero's round token: the first letter on their own colour. */
export function Token({ name, ring = "border-[#8a5a30]", size = "size-9" }: { name: string; ring?: string; size?: string }) {
  return (
    <span
      aria-hidden
      data-notr
      className={`flex shrink-0 items-center justify-center rounded-full border-2 font-bold ${size} ${ring}`}
      style={{ background: `hsl(${hueOf(name)} 38% 32%)`, color: "#fff" }}
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

export function TalkWindow({
  messages,
  hero,
  label,
  empty,
  emptyIcon,
  look: tone = "fire",
  ringOf,
  busy,
  onSay,
}: {
  messages: Line[];
  hero: string;
  label: string;
  /** What stands in the window while nobody has spoken. */
  empty: string;
  emptyIcon: string;
  look?: keyof typeof LOOK;
  /** The colour of the ring round a speaker's token. */
  ringOf: (name: string) => string | undefined;
  busy: boolean;
  onSay: (text: string, replyTo?: string) => Promise<boolean>;
}) {
  const look = LOOK[tone];
  const [text, setText] = useState("");
  /** The line being answered. */
  const [reply, setReply] = useState<Line | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const answer = (m: Line) => {
    setReply(m);
    input.current?.focus();
  };
  const box = useRef<HTMLDivElement>(null);
  /** Scrolled up to older lines: the newest line's id at that moment ("" for none), so later ones can be announced. */
  const [left, setLeft] = useState<string | null>(null);
  const toNewest = () => box.current?.scrollTo({ top: 0 });
  const speak = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    if (await onSay(text, reply?.id)) {
      setText("");
      setReply(null);
      toNewest();
    }
  };

  return (
    <>
      {/* A window of one size however much is said. Newest at the bottom: the reversed column keeps the list there by itself (its scrollTop is 0 at the bottom, negative above). */}
      <div className="relative">
        <div
          ref={box}
          onScroll={(e) => {
            const up = e.currentTarget.scrollTop < -60;
            setLeft((was) => (up ? (was ?? messages[0]?.id ?? "") : null));
          }}
          className="flex h-96 max-h-[60vh] flex-col-reverse gap-3 overflow-y-auto overscroll-contain rounded-lg border border-zinc-800 bg-zinc-950/50 p-2.5"
          role="log"
          tabIndex={0}
          aria-label={label}
        >
          {messages.length === 0 && (
            <p className="m-auto text-center text-zinc-500">
              <span aria-hidden>{emptyIcon}</span> <span>{empty}</span>
            </p>
          )}
          {bySpeaker(messages).map((group) => {
            const { id, name, level, tag } = group[0];
            const mine = name === hero;
            return (
              <div key={id} className={`flex items-start gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                <Token name={name} ring={ringOf(name)} />
                <div className={`flex min-w-0 flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                  <p className="max-w-full text-xs break-words">
                    <ClanTag tag={tag} />
                    <span data-notr className={`font-bold ${mine ? "text-amber-300" : "text-sky-400"}`}>
                      {name}
                    </span>
                    <span className="text-zinc-500">[{level}]</span>
                  </p>
                  {[...group].reverse().map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-full rounded-2xl border px-3 py-1.5 break-words ${
                        mine
                          ? `rounded-tr-sm ${look.mine}`
                          : `rounded-tl-sm bg-zinc-900/70 ${m.replyTo?.name === hero ? "border-yellow-400/80" : "border-zinc-700/70"}`
                      }`}
                    >
                      {m.replyTo && (
                        <p data-notr className={`mb-1 truncate border-l-2 pl-2 text-xs text-zinc-400 ${look.quote}`}>
                          <span className={`font-bold ${m.replyTo.name === hero ? "text-amber-300" : "text-sky-400"}`}>{m.replyTo.name}</span>: {m.replyTo.text}
                        </p>
                      )}
                      {/* What heroes say stays as said; only the realm's own news of castles is translated. */}
                      <span data-notr={m.text.startsWith("🏰 ") ? undefined : true} className="text-zinc-200">
                        {m.text}
                      </span>{" "}
                      <span className="ml-1 text-[11px] whitespace-nowrap text-zinc-500">{when(m.at)}</span>
                      {!mine && (
                        <button type="button" onClick={() => answer(m)} className={`ml-2 py-1 text-xs whitespace-nowrap ${look.reply}`}>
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
        {left !== null && (
          <button
            type="button"
            onClick={toNewest}
            className={`absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap shadow-lg active:scale-95 ${look.key}`}
          >
            <span aria-hidden>↓</span> <span>{messages[0] && messages[0].id !== left ? "New messages" : "To the newest"}</span>
          </button>
        )}
      </div>

      <form onSubmit={speak} className="flex flex-col gap-2">
        {reply && (
          <div className={`flex items-center gap-2 rounded-lg border-l-4 bg-zinc-950/60 py-1 pl-2 text-sm ${look.quote}`}>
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
            aria-label="Say something"
            onChange={(e) => setText(e.target.value)}
            className={`min-w-0 flex-1 rounded-full border bg-zinc-950 px-4 py-2 text-base text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${look.input}`}
          />
          <button type="submit" disabled={busy || !text.trim()} className={`rounded-full border px-4 font-bold active:scale-95 disabled:opacity-40 ${look.key}`}>
            Say
          </button>
        </div>
        <Smileys onPick={(e) => setText((t) => (t + e).slice(0, CITY.chatLength))} />
      </form>
    </>
  );
}
