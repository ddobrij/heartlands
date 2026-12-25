"use client";

// The clan chat: a talk in the clan's hall under its banners. Spoken from anywhere: Info, Clan chat, and on the clan's page.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { ClanRank } from "@/content/clans";
import { RANK_LABEL } from "@/content/clans";
import type { ChatData } from "./city";
import { markChatSeen } from "./chat-seen";
import { NoAnswer, getJson } from "./lib/api";
import { TalkWindow, Token } from "./talk-window";
import { ClanTag } from "./ui";

const RANK = {
  leader: { mark: "👑", ring: "border-amber-400" },
  officer: { mark: "🛡", ring: "border-sky-400" },
  member: { mark: "", ring: "border-slate-500" },
} as const satisfies Record<ClanRank, { mark: string; ring: string }>;

/** One long banner with a gold emblem. */
function Banner({ x, delay = "0s" }: { x: number; delay?: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-19 8H19" stroke="#c9a14a" strokeWidth="3" strokeLinecap="round" />
      <path d="M-15 9H15V62L0 52L-15 62z" fill="#234f94" />
      <path d="M-15 9H-10V58.7L-15 62zM10 9H15V62L10 58.7z" fill="#c9a14a" />
      <path className="tp-pulse" style={{ animationDelay: delay }} d="M0 19l3 7 7.5.6-5.7 5 1.8 7.4L0 35l-6.6 4 1.8-7.4-5.7-5L-3 26z" fill="#ffd97a" />
    </g>
  );
}

function Torch({ x, delay = "0s" }: { x: number; delay?: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <circle className="tp-pulse" style={{ animationDelay: delay }} cx="0" cy="36" r="24" fill="url(#cc-glow)" />
      <path d="M-3 44H3L1.5 64H-1.5z" fill="#7a4c2a" />
      <path d="M-5 42H5V46H-5z" fill="#9aa3b5" />
      <path className="tp-pulse" style={{ animationDelay: delay }} d="M0 24c3 7 7 10 5 15-1.5 4-8.5 4-10 0-2-5 2-8 5-15z" fill="#ff9a3c" />
      <path d="M0 32c1.5 3 3 5 2 7-.8 2-3.2 2-4 0-1-2 .5-4 2-7z" fill="#fff0b0" />
      <circle className="tp-rise" style={{ animationDelay: delay }} cx="2" cy="26" r="1" fill="#ffc861" />
    </g>
  );
}

/** The clan's hall over the chat. Its colours are its own in every theme, like a painting. */
function Hall() {
  return (
    <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMax slice" aria-hidden className="block h-24 w-full">
      <defs>
        <linearGradient id="cc-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141b2e" />
          <stop offset="1" stopColor="#2b3857" />
        </linearGradient>
        <radialGradient id="cc-glow">
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="96" fill="url(#cc-wall)" />
      {/* Stone blocks. */}
      {[16, 32, 48, 64, 80].map((y, i) => (
        <path key={y} d={`M0 ${y}H360${Array.from({ length: 10 }, (_, k) => `M${k * 40 + (i % 2) * 20} ${y - 16}V${y}`).join("")}`} stroke="#0b1020" strokeOpacity="0.5" fill="none" />
      ))}
      {/* A tall window with the night behind it. */}
      <path d="M158 66V30a22 22 0 0 1 44 0V66z" fill="#55617f" />
      <path d="M162 66V30a18 18 0 0 1 36 0V66z" fill="#0d1836" />
      <circle cx="188" cy="29" r="5" fill="#f3ecd0" />
      <circle className="tp-twinkle" cx="171" cy="27" r="1.1" fill="#fff" />
      <circle className="tp-twinkle" style={{ animationDelay: "1.4s" }} cx="174" cy="45" r="0.9" fill="#fff" />
      <path d="M180 12V66M162 38H198" stroke="#55617f" strokeWidth="2.5" />
      <Banner x={52} />
      <Banner x={124} delay="1.1s" />
      <Banner x={236} delay="0.6s" />
      <Banner x={308} delay="1.7s" />
      <Torch x={88} />
      <Torch x={272} delay="0.8s" />
      {/* The long table with mugs and a map. */}
      <path d="M96 76H264L276 96H84z" fill="#6d431f" />
      <path d="M96 74H264V79H96z" fill="#96632f" />
      <path d="M158 69l44-1 5 7H154z" fill="#e8d9ae" />
      <path d="M166 72l9-2 8 3 10-3" stroke="#a5482e" strokeWidth="1.2" fill="none" />
      <path d="M122 66h8v9h-8zM228 66h8v9h-8z" fill="#b9c1cf" />
      <path d="M130 68h3v5h-3M236 68h3v5h-3" stroke="#b9c1cf" strokeWidth="1.3" fill="none" />
    </svg>
  );
}

type ClanChatData = ChatData & { clan: { name: string; tag: string; online: { name: string; rank: ClanRank }[] } | null };

export function ClanTalk({ hero, busy, act }: { hero: string; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const queryClient = useQueryClient();
  const queryKey = ["chat", "clan"];
  const { data, error } = useQuery({
    queryKey,
    queryFn: () => getJson<ClanChatData>("/api/chat?room=clan"),
    refetchInterval: (q) => (q.state.error && !(q.state.error instanceof NoAnswer) ? false : 20_000),
  });
  const newest = data?.messages[0]?.at;
  // Reading the talk puts out the blue letter.
  useEffect(() => {
    if (newest) markChatSeen("clan", hero, new Date(newest).getTime());
  }, [hero, newest]);
  const say = async (text: string, replyTo?: string) => {
    const ok = await act("/api/chat", { text, room: "clan", replyTo });
    if (ok) await queryClient.invalidateQueries({ queryKey });
    return ok;
  };
  const online = data?.clan?.online ?? [];

  return (
    <section className="overflow-hidden rounded-xl border border-sky-700/60 bg-gradient-to-b from-sky-950/50 to-zinc-950/40">
      <div className="relative">
        <Hall />
        <h3
          className="absolute bottom-0 left-0 flex w-full items-center gap-2 px-3 pt-6 pb-1.5 font-bold"
          style={{ color: "#d6e6ff", background: "linear-gradient(transparent, rgba(6, 10, 22, 0.88))" }}
        >
          <span aria-hidden>💬</span>
          <span>Clan chat</span>
          {data?.clan && (
            <span className="min-w-0 truncate">
              <ClanTag tag={data.clan.tag} />
              <span data-notr>{data.clan.name}</span>
            </span>
          )}
        </h3>
      </div>
      {!data && error && <p className="p-3 text-red-400">{error.message}</p>}
      {data && (
        <div className="flex flex-col gap-3 p-3">
          {online.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className="text-xs text-zinc-400">
                <span aria-hidden className="text-emerald-400">
                  ●
                </span>{" "}
                <span>{`In the game now: ${online.length}`}</span>
              </p>
              <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                {online.map((m) => (
                  <li key={m.name} title={RANK_LABEL[m.rank]} className="flex items-center gap-1.5 rounded-full border border-zinc-700/70 bg-zinc-950/50 py-0.5 pr-2 pl-0.5 text-xs">
                    <Token name={m.name} ring={RANK[m.rank].ring} size="size-6" />
                    <span data-notr className="text-zinc-200">
                      {m.name}
                    </span>
                    {RANK[m.rank].mark && <span aria-hidden>{RANK[m.rank].mark}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <TalkWindow
            messages={data.messages}
            hero={hero}
            label="Clan chat"
            empty="The hall is quiet under the banners. Say the first word!"
            emptyIcon="🛡"
            look="clan"
            ringOf={(name) => RANK[online.find((m) => m.name === name)?.rank ?? "member"].ring}
            busy={busy}
            onSay={say}
          />
          <p className="text-xs text-zinc-500">Only your clan hears you. When a clanmate answers you, a blue letter ✉ shows beside your stamina.</p>
        </div>
      )}
    </section>
  );
}
