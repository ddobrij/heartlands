"use client";

// The house chat: a talk by the fireplace for the owner, friends with a key and the tenants the owner lets in.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CITY } from "@/content/city";
import { HOUSE, type HouseChatAccess } from "@/content/houses";
import type { ChatData } from "./city";
import { houseSeenKey, markChatSeen } from "./chat-seen";
import { getJson } from "./lib/api";
import { when } from "./talk";
import { bySpeaker, hueOf } from "./tavern";
import { Btn, ClanTag, Smileys } from "./ui";

type Member = { name: string; level: number; role: "owner" | "friend" | "tenant" };

type HouseChatData = {
  house: string;
  /** Standing at the house; from elsewhere the chat can only be read. */
  canSpeak: boolean;
  access: Exclude<HouseChatAccess, "locked">;
  askAgainAt: string | null;
  members: Member[];
  requests: { name: string; level: number }[];
  messages: ChatData["messages"];
};

const ROLE = {
  owner: { mark: "👑", label: "Owner", ring: "border-amber-400" },
  friend: { mark: "🔑", label: "Friend", ring: "border-emerald-500" },
  tenant: { mark: "🛏", label: "Tenant", ring: "border-sky-500" },
} as const;

/** The fireplace wall over the chat. Its colours are its own in every theme, like a painting. */
function Hearth() {
  return (
    <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMax slice" aria-hidden className="block h-24 w-full">
      <defs>
        <linearGradient id="hc-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1a12" />
          <stop offset="1" stopColor="#4a2c1a" />
        </linearGradient>
        <radialGradient id="hc-glow" cx="0.5" cy="0.85" r="0.6">
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hc-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff7a1a" />
          <stop offset="1" stopColor="#ffd76a" />
        </linearGradient>
      </defs>
      <rect width="360" height="96" fill="url(#hc-wall)" />
      {[18, 36, 54, 72].map((y) => (
        <path key={y} d={`M0 ${y}H360`} stroke="#1d110b" strokeOpacity="0.45" />
      ))}
      {/* A night window on the left. */}
      <rect x="34" y="18" width="46" height="46" rx="4" fill="#7a4c2a" />
      <rect x="38" y="22" width="38" height="38" rx="2" fill="#16233f" />
      <circle cx="65" cy="33" r="5" fill="#f3ecd0" />
      <circle className="tp-twinkle" cx="47" cy="32" r="1.1" fill="#fff" />
      <circle className="tp-twinkle" style={{ animationDelay: "1.3s" }} cx="52" cy="50" r="0.9" fill="#fff" />
      <path d="M57 22V60M38 41H76" stroke="#7a4c2a" strokeWidth="2.5" />
      {/* A shelf with books and a candle on the right. */}
      <rect x="276" y="50" width="58" height="4" rx="1" fill="#8a5a30" />
      <path d="M281 34h6v16h-6z" fill="#8f3b34" />
      <path d="M288 30h5v20h-5z" fill="#3f6b57" />
      <path d="M294 36h7v14h-7z" fill="#b08a3c" />
      <path d="M302 32h5v18h-5z" fill="#3d5580" />
      <path d="M320 38h5v12h-5z" fill="#efe3c2" />
      <path className="tp-pulse" d="M322.5 28c3 4 2.5 8 0 8s-3-4 0-8z" fill="#ffd76a" />
      {/* The fireplace. */}
      <path d="M130 30H230V96H130z" fill="#6d5f57" />
      <path d="M124 24H236V32H124z" fill="#8a5a30" />
      <path d="M130 48H146M130 64H146M130 80H146M214 48H230M214 64H230M214 80H230" stroke="#4a403a" strokeWidth="1.5" />
      <path d="M146 96V62C146 46 214 46 214 62V96z" fill="#170d08" />
      <path d="M160 90l40-6M160 84l40 6" stroke="#7a4c2a" strokeWidth="6" strokeLinecap="round" />
      <path className="tp-pulse" d="M180 50c4 11 19 16 15 29-2 8-28 8-30 0-3-11 11-14 15-29z" fill="url(#hc-flame)" />
      <path className="tp-pulse" style={{ animationDelay: "0.9s" }} d="M181 64c2 6 9 9 7 15-2 5-14 5-15 0-1-6 6-8 8-15z" fill="#fff0b0" />
      <circle className="tp-rise" cx="172" cy="60" r="1.2" fill="#ffc861" />
      <circle className="tp-rise" style={{ animationDelay: "1.7s" }} cx="188" cy="58" r="1" fill="#ffc861" />
      <rect className="tp-pulse" width="360" height="96" fill="url(#hc-glow)" />
    </svg>
  );
}

function Token({ name, ring = "border-[#8a5a30]", size = "size-9" }: { name: string; ring?: string; size?: string }) {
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

/** What a tenant who is not in the chat sees: a door to knock on. */
function Knock({ data, busy, onAsk }: { data: HouseChatData; busy: boolean; onAsk: () => void }) {
  const waiting = data.access === "asked";
  return (
    <div className="flex flex-col items-center gap-2 p-4 text-center">
      <span aria-hidden className="text-3xl">
        {waiting ? "⏳" : "🚪"}
      </span>
      <p className="font-bold text-amber-200">
        {waiting ? "Your request is with the owner" : data.askAgainAt ? "The owner did not let you in" : "They talk by the fire here"}
      </p>
      <p className="text-xs text-zinc-400">
        {waiting
          ? "Once the owner lets you in, the talk opens here and a letter comes to you."
          : data.askAgainAt
            ? `You may ask again in ${Math.max(1, Math.ceil((new Date(data.askAgainAt).getTime() - new Date().getTime()) / 3_600_000))} h.`
            : "Tenants join the chat when the owner agrees. Ask to be let in."}
      </p>
      {!waiting && !data.askAgainAt && (
        <Btn onClick={onAsk} disabled={busy} tone="gold" className="w-full">
          <span aria-hidden>✉</span> <span>Ask to join the chat</span>
        </Btn>
      )}
    </div>
  );
}

/** A house chat the hero is in, as Info lists it. */
export type HouseChatLink = { id: string; name: string | null; owner: string; mine: boolean; place: string; recent: number; answers: number[] };

/** House chats in Info: read from anywhere. With keys to several houses, their names stand on top. */
export function HouseChats({ houses, hero, busy, act }: { houses: HouseChatLink[]; hero: string; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const [picked, setPicked] = useState<string | null>(null);
  const on = houses.find((h) => h.id === picked) ?? houses[0];
  if (!on) return <p className="text-zinc-500">You are not in any house chat.</p>;
  const title = (h: HouseChatLink) => (h.name ? <span data-notr>{h.name}</span> : <span>{`${h.owner}'s house`}</span>);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-bold">House chat</h2>
      {houses.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist">
          {houses.map((h) => (
            <button
              key={h.id}
              type="button"
              role="tab"
              aria-selected={h.id === on.id}
              onClick={() => setPicked(h.id)}
              className={`max-w-full rounded-lg border px-3 py-1.5 text-sm break-words ${
                h.id === on.id ? "border-amber-500 bg-amber-950 font-bold text-amber-200" : "border-zinc-700 bg-zinc-900/50 text-zinc-300 hover:border-amber-600"
              }`}
            >
              {title(h)}
            </button>
          ))}
        </div>
      )}
      <p className="text-sm text-zinc-400">
        <span aria-hidden>🏠</span> {title(on)} <span className="text-zinc-500">· </span>
        <span className="text-zinc-500">{on.place}</span>
      </p>
      <HouseChat key={on.id} hero={hero} place={on.id} house={on.id} busy={busy} act={act} />
    </section>
  );
}

export function HouseChat({ hero, place, house, busy, act }: { hero: string; place: string; /** This house's chat, from anywhere; without it, the house the hero stands at. */ house?: string; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const queryClient = useQueryClient();
  const queryKey = ["house", "chat", place];
  const { data, error } = useQuery({
    queryKey,
    queryFn: () => getJson<HouseChatData>(house ? `/api/house/chat?house=${encodeURIComponent(house)}` : "/api/house/chat"),
    refetchInterval: (q) => (q.state.error ? false : 10_000),
  });
  const [text, setText] = useState("");
  /** The line being answered. */
  const [reply, setReply] = useState<ChatData["messages"][number] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const answer = (m: ChatData["messages"][number]) => {
    setReply(m);
    input.current?.focus();
  };
  const houseId = data?.house;
  const newest = data?.messages[0]?.at;
  // Reading the talk puts out the yellow mark in Info.
  useEffect(() => {
    if (houseId && newest) markChatSeen("house", houseSeenKey(hero, houseId), new Date(newest).getTime());
  }, [hero, houseId, newest]);
  const box = useRef<HTMLDivElement>(null);
  /** Scrolled up to older lines: the newest line's id at that moment ("" for none), so later ones can be announced. */
  const [left, setLeft] = useState<string | null>(null);
  const toNewest = () => box.current?.scrollTo({ top: 0 });
  /** The tenant the owner is about to show out: asked once more. */
  const [out, setOut] = useState<string | null>(null);
  const send = async (body: unknown) => {
    const ok = await act("/api/house/chat", body);
    await queryClient.invalidateQueries({ queryKey });
    return ok;
  };
  const speak = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    if (await send({ action: "say", text, replyTo: reply?.id })) {
      setText("");
      setReply(null);
      toNewest();
    }
  };

  const frame = (inside: ReactNode) => (
    <section className="overflow-hidden rounded-xl border border-amber-700/60 bg-gradient-to-b from-amber-950/50 to-zinc-950/40">
      <div className="relative">
        <Hearth />
        <h3
          className="absolute bottom-0 left-0 flex w-full items-center gap-2 px-3 pt-6 pb-1.5 font-bold"
          style={{ color: "#ffe3a8", background: "linear-gradient(transparent, rgba(20, 10, 5, 0.85))" }}
        >
          <span aria-hidden>💬</span>
          <span>By the fireplace</span>
        </h3>
      </div>
      {inside}
    </section>
  );

  if (!data) return error ? frame(<p className="p-3 text-red-400">{error.message}</p>) : null;
  const { access, canSpeak, members, messages } = data;
  // The owner minds the door only at the house.
  const requests = canSpeak ? data.requests : [];
  if (access !== "owner" && access !== "friend" && access !== "tenant")
    return frame(<Knock data={data} busy={busy} onAsk={() => void send({ action: "ask" })} />);

  return frame(
    <div className="flex flex-col gap-3 p-3">
      {requests.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-500/70 bg-amber-950/60 p-2.5">
          <p className="font-bold text-amber-200">
            <span aria-hidden>🔔</span> <span>Asking to join the chat</span>
          </p>
          {requests.map((r) => (
            <div key={r.name} className="flex flex-wrap items-center gap-2">
              <Token name={r.name} size="size-8" />
              <p className="min-w-0 flex-1 basis-40 break-words">
                <span data-notr className="font-bold text-zinc-100">
                  {r.name}
                </span>
                <span className="text-zinc-500">[{r.level}]</span>
              </p>
              <div className="flex flex-1 gap-2">
                <Btn onClick={() => void send({ action: "accept", name: r.name })} disabled={busy} tone="go" className="flex-1 py-1.5 text-xs whitespace-nowrap">
                  Let in
                </Btn>
                <Btn onClick={() => void send({ action: "decline", name: r.name })} disabled={busy} tone="danger" className="flex-1 py-1.5 text-xs whitespace-nowrap">
                  Turn down
                </Btn>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Who sits by the fire. */}
      <ul className="flex flex-wrap gap-1.5" aria-label="In the chat">
        {members.map((m) => (
          <li key={m.name} title={ROLE[m.role].label} className="flex items-center gap-1.5 rounded-full border border-zinc-700/70 bg-zinc-950/50 py-0.5 pr-2 pl-0.5 text-xs">
            <Token name={m.name} ring={ROLE[m.role].ring} size="size-6" />
            <span data-notr className="text-zinc-200">
              {m.name}
            </span>
            <span aria-hidden>{ROLE[m.role].mark}</span>
            {access === "owner" && canSpeak && m.role === "tenant" && (
              <button type="button" onClick={() => setOut(m.name)} disabled={busy} aria-label="Remove from the chat" title="Remove from the chat" className="-my-1 -mr-1 px-1.5 py-1 text-zinc-500 hover:text-rose-300">
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      {out && members.some((m) => m.name === out) && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-700 bg-rose-950/40 p-2">
          <p className="min-w-0 flex-1 text-rose-300">{`Remove ${out} from the chat? The room stays theirs.`}</p>
          <Btn onClick={async () => (await send({ action: "remove", name: out })) && setOut(null)} disabled={busy} tone="danger" className="py-1.5 text-xs">
            Remove
          </Btn>
          <Btn onClick={() => setOut(null)} className="py-1.5 text-xs">
            No
          </Btn>
        </div>
      )}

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
          aria-label="House chat"
        >
          {messages.length === 0 && (
            <p className="m-auto text-center text-zinc-500">
              <span aria-hidden>🔥</span> <span>Only the fire crackles. Say the first word!</span>
            </p>
          )}
          {bySpeaker(messages).map((group) => {
            const { id, name, level, tag } = group[0];
            const mine = name === hero;
            const role = members.find((m) => m.name === name)?.role;
            return (
              <div key={id} className={`flex items-start gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                <Token name={name} ring={role && ROLE[role].ring} />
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
                          ? "rounded-tr-sm border-amber-700/60 bg-amber-950/70"
                          : `rounded-tl-sm bg-zinc-900/70 ${m.replyTo?.name === hero ? "border-yellow-400/80" : "border-zinc-700/70"}`
                      }`}
                    >
                      {m.replyTo && (
                        <p data-notr className="mb-1 truncate border-l-2 border-amber-500 pl-2 text-xs text-zinc-400">
                          <span className={`font-bold ${m.replyTo.name === hero ? "text-amber-300" : "text-sky-400"}`}>{m.replyTo.name}</span>: {m.replyTo.text}
                        </p>
                      )}
                      <span data-notr className="text-zinc-200">
                        {m.text}
                      </span>{" "}
                      <span className="ml-1 text-[11px] whitespace-nowrap text-zinc-500">{when(m.at)}</span>
                      {!mine && canSpeak && (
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
        {left !== null && (
          <button
            type="button"
            onClick={toNewest}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-amber-500 bg-amber-950 px-3 py-1.5 text-xs font-bold whitespace-nowrap text-amber-200 shadow-lg active:scale-95"
          >
            <span aria-hidden>↓</span> <span>{messages[0] && messages[0].id !== left ? "New messages" : "To the newest"}</span>
          </button>
        )}
      </div>

      {canSpeak ? (
        <form onSubmit={speak} className="flex flex-col gap-2">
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
              aria-label="Say something"
              onChange={(e) => setText(e.target.value)}
              className="min-w-0 flex-1 rounded-full border border-amber-900/70 bg-zinc-950 px-4 py-2 text-base text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
            />
            <button type="submit" disabled={busy || !text.trim()} className="rounded-full border border-amber-500 bg-amber-950 px-4 font-bold text-amber-200 active:scale-95 disabled:opacity-40">
              Say
            </button>
          </div>
          <Smileys onPick={(e) => setText((t) => (t + e).slice(0, CITY.chatLength))} />
        </form>
      ) : (
        <p className="rounded-xl border border-amber-900/60 bg-amber-950/25 p-2.5 text-sm text-zinc-400">You can read from here. To speak, come to the house.</p>
      )}
      {access === "owner" && canSpeak && <p className="text-xs text-zinc-500">{`Friends with a key are in the chat at once. Tenants ask, and you decide. At most ${HOUSE.maxKeys} friends and ${HOUSE.maxTenants} tenants.`}</p>}
    </div>,
  );
}
