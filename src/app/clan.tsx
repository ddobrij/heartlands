"use client";

import { HeroNameField } from "./hero-name-field";
// Clans: your clan (members, ranks, treasury, chat), invitations, the clan rating,
// and the form to found a clan in the Guild Hall.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { CLAN, RANK_LABEL, isLeader, mayInvite, mayKick, type ClanRank } from "@/content/clans";
import { SPELLS, type SpellKey } from "@/content/spells";
import { getJson } from "./lib/api";
import { ChatRoom, type Props } from "./city";
import { Act, Btn, ClanTag, Divider } from "./ui";
import { ClanCastles, type CastlesData } from "./castle";
import { HeroPage } from "./hero-page";

export type ClanData = {
  clan: {
    id: string;
    name: string;
    tag: string;
    treasury: number;
    description: string | null;
    rules: string | null;
    score: number;
    members: { name: string; level: number; rank: ClanRank; online: boolean; here: boolean; hp: number; maxHp: number; me: boolean }[];
    requests: { name: string; level: number; at: string; inClan: boolean }[];
  } | null;
  rank: ClanRank;
  invites: { clanId: string; name: string; tag: string }[];
  asked: string[];
  top: { name: string; tag: string; members: number; score: number }[];
  heal: SpellKey | null;
};

export type ClanView = {
  id: string;
  name: string;
  tag: string;
  score: number;
  description: string | null;
  rules: string | null;
  founded: string;
  castles: number;
  members: { name: string; level: number; rank: ClanRank; online: boolean }[];
  mine: boolean;
  asked: boolean;
};

const RANK_ICON: Record<ClanRank, string> = { leader: "👑", officer: "🛡", member: "·" };

/** A small coloured badge for a rank. */
function RankBadge({ rank }: { rank: ClanRank }) {
  const tone = rank === "leader" ? "border-amber-500 text-amber-300" : rank === "officer" ? "border-sky-600 text-sky-300" : "border-zinc-700 text-zinc-400";
  return <span className={`rounded border px-1.5 text-xs ${tone}`}>{RANK_LABEL[rank]}</span>;
}

function Dot({ online }: { online: boolean }) {
  return (
    <span className={online ? "text-emerald-400" : "text-zinc-600"} title={online ? "online" : "offline"}>
      ●
    </span>
  );
}

/** The clan's banner: tag, name and a row of numbers. */
function Banner({ tag, name, chips }: { tag: string; name: string; chips: ReactNode[] }) {
  return (
    <div className="flex flex-col gap-2 rounded border border-amber-700 bg-amber-950/30 p-3">
      <p className="text-lg font-bold">
        <ClanTag tag={tag} />
        <span data-notr>{name}</span>
      </p>
      <div className="flex flex-wrap gap-2 text-xs">
        {chips.map((chip, i) => (
          <span key={i} className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-300">
            {chip}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The clan's own words: a description under the banner and its rules, folded. */
function ClanTexts({ description, rules }: { description: string | null; rules: string | null }) {
  const [open, setOpen] = useState(false);
  if (!description && !rules) return null;
  return (
    <div className="flex flex-col gap-2">
      {description && (
        <p data-notr className="border-l-2 border-amber-700 pl-3 whitespace-pre-line text-zinc-300 italic">
          {description}
        </p>
      )}
      {rules && (
        <div className="rounded border border-zinc-700">
          <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-3 py-2 text-left font-bold text-amber-200">
            <span>📜 Clan rules</span>
            <span className="text-zinc-500">{open ? "▾" : "▸"}</span>
          </button>
          {open && (
            <p data-notr className="border-t border-zinc-800 px-3 py-2 text-sm whitespace-pre-line text-zinc-300">
              {rules}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** For the leader and deputies: write the description and the rules. */
function TextsEditor({ description, rules, busy, run }: { description: string | null; rules: string | null; busy: boolean; run: (body: Record<string, unknown>) => Promise<boolean> }) {
  const [desc, setDesc] = useState(description ?? "");
  const [rule, setRule] = useState(rules ?? "");
  const changed = desc !== (description ?? "") || rule !== (rules ?? "");
  const box = "w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100 placeholder:text-zinc-600";
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs tracking-wide text-zinc-500 uppercase">Description and rules</p>
      <label className="flex flex-col gap-1">
        <span className="flex justify-between text-sm text-zinc-400">
          <span>Description</span>
          <span className="text-xs text-zinc-600" data-notr>
            {desc.length}/{CLAN.descriptionMax}
          </span>
        </span>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={CLAN.descriptionMax} rows={3} placeholder="Who you are and whom you look for…" className={box} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="flex justify-between text-sm text-zinc-400">
          <span>Rules</span>
          <span className="text-xs text-zinc-600" data-notr>
            {rule.length}/{CLAN.rulesMax}
          </span>
        </span>
        <textarea value={rule} onChange={(e) => setRule(e.target.value)} maxLength={CLAN.rulesMax} rows={5} placeholder={"1. …\n2. …"} className={box} />
      </label>
      <Btn onClick={() => run({ action: "write", description: desc, rules: rule })} disabled={busy || !changed} tone="gold" className="w-full py-2">
        Save
      </Btn>
    </div>
  );
}

/** Leader and deputies on top, everyone else below. */
function Roster({
  members,
  extra,
  onHero,
}: {
  members: ClanView["members"];
  extra?: (m: ClanView["members"][number]) => ReactNode;
  onHero?: (name: string) => void;
}) {
  const heads = members.filter((m) => m.rank !== "member");
  const rest = members.filter((m) => m.rank === "member");
  const row = (m: ClanView["members"][number]) => (
    <div key={m.name} className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Dot online={m.online} />
      <span className="w-5 text-center" aria-hidden>
        {RANK_ICON[m.rank]}
      </span>
      <button
        type="button"
        data-notr
        onClick={() => onHero?.(m.name)}
        disabled={!onHero}
        className={`${m.rank === "leader" ? "font-bold text-amber-200" : "text-sky-300"} enabled:hover:underline`}
      >
        {m.name}
      </button>
      <span className="text-zinc-500" data-notr>
        [{m.level}]
      </span>
      {m.rank !== "member" && <RankBadge rank={m.rank} />}
      {extra?.(m)}
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <p className="text-xs tracking-wide text-zinc-500 uppercase">Leadership</p>
        {heads.map(row)}
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-xs tracking-wide text-zinc-500 uppercase">
          Members ({rest.length})
        </p>
        {rest.length === 0 ? <p className="text-sm text-zinc-600">No one else yet.</p> : rest.map(row)}
      </div>
    </div>
  );
}

function Input({ value, onChange, placeholder, max, width = "w-40" }: { value: string; onChange: (v: string) => void; placeholder: string; max: number; width?: string }) {
  return (
    <input
      className={`${width} border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100 placeholder:text-zinc-600`}
      value={value}
      placeholder={placeholder}
      maxLength={max}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function useClan() {
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ["clan"], queryFn: () => getJson<ClanData>("/api/clan"), refetchInterval: 60_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["clan"] });
  return { data, refresh };
}

/** Info → Clan. */
export function ClanPage({ c, busy, act, messages }: Props) {
  const { data, refresh } = useClan();
  const castles = useQuery({ queryKey: ["castles"], queryFn: () => getJson<CastlesData>("/api/castle"), refetchInterval: 60_000 });
  const [invite, setInvite] = useState("");
  const [gold, setGold] = useState("");
  const [confirm, setConfirm] = useState("");
  const [leadTo, setLeadTo] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [hero, setHero] = useState<string | null>(null);
  const [manage, setManage] = useState(false);
  const run = async (body: Record<string, unknown>) => {
    const ok = await act("/api/clan", body);
    refresh();
    return ok;
  };
  const d = data.data;
  const n = Number(gold);

  if (data.error) return <p className="text-red-400">{data.error.message}</p>;
  if (!d) return <p className="text-zinc-500">…</p>;
  if (hero) return <HeroPage name={hero} c={c} onBack={() => setHero(null)} />;
  if (open) return <OtherClan tag={open} busy={busy} act={act} messages={messages} onBack={() => setOpen(null)} onHero={setHero} />;
  const requests = d.clan?.requests ?? [];

  return (
    <div className="flex flex-col gap-3">
      {messages}
      {!d.clan ? (
        <>
          <h2 className="font-bold">Clan</h2>
          <p className="text-zinc-400">You are not in a clan.</p>
          {d.invites.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-amber-300">Invitations:</p>
              {d.invites.map((i) => (
                <div key={i.clanId} className="flex flex-wrap items-center gap-3">
                  <span>
                    <ClanTag tag={i.tag} />
                    <span data-notr>{i.name}</span>
                  </span>
                  <Btn onClick={() => run({ action: "accept", clanId: i.clanId })} disabled={busy} tone="go" className="px-3 py-1">
                    Join
                  </Btn>
                  <Act onClick={() => run({ action: "decline", clanId: i.clanId })} disabled={busy}>
                    decline
                  </Act>
                </div>
              ))}
            </div>
          )}
          <p className="text-sm text-zinc-500">
            Found your own clan in any Guild Hall: {CLAN.foundPrice.toLocaleString("en")} gold, from level {CLAN.foundLevel}. Or open a clan in the rating below and ask to join.
          </p>
        </>
      ) : (
        <>
          <Banner
            tag={d.clan.tag}
            name={d.clan.name}
            chips={[
              <span key="r">★ <span>Rating</span> {d.clan.score}</span>,
              <span key="m">
                👥 {d.clan.members.length}
              </span>,
              <span key="t">💰 {d.clan.treasury.toLocaleString("en")} <span>gold</span></span>,
              <span key="y">
                <span>Your rank:</span> {RANK_LABEL[d.rank]}
              </span>,
            ]}
          />
          <ClanTexts description={d.clan.description} rules={d.clan.rules} />
          <Roster
            members={d.clan.members}
            onHero={setHero}
            extra={(m) => {
              const full = d.clan!.members.find((x) => x.name === m.name)!;
              return (
                <>
                  {full.me && <span className="text-xs text-zinc-500">(you)</span>}
                  {full.here && <span className="text-xs text-zinc-500">· here, ♥ {full.hp}/{full.maxHp}</span>}
                  {full.here && d.heal && full.hp < full.maxHp && (
                    <Btn onClick={() => run({ action: "heal", name: full.name })} disabled={busy} tone="go" className="px-2 py-0.5 text-sm">
                      ✚ {SPELLS[d.heal].name}
                    </Btn>
                  )}
                </>
              );
            }}
          />

          {mayInvite(d.rank) && (
            <div className={`flex flex-col gap-3 rounded border p-3 ${requests.length > 0 ? "border-amber-500" : "border-zinc-700"}`}>
              <button type="button" onClick={() => setManage((v) => !v)} className="flex items-center justify-between text-left font-bold text-amber-300">
                <span>
                  ⚙ Clan management
                  {requests.length > 0 && <span className="ml-2 rounded-full bg-amber-500 px-2 text-xs text-black">{requests.length}</span>}
                </span>
                <span className="text-zinc-500">{manage || requests.length > 0 ? "▾" : "▸"}</span>
              </button>
              {(manage || requests.length > 0) && (
                <>
                  <div className="flex flex-col gap-1">
                    <p className="text-xs tracking-wide text-zinc-500 uppercase">Requests to join</p>
                    {requests.length === 0 && <p className="text-sm text-zinc-600">No requests.</p>}
                    {requests.map((r) => (
                      <div key={r.name} className="flex flex-wrap items-center gap-2 rounded bg-zinc-900 px-2 py-1">
                        <span data-notr className="text-sky-300">
                          {r.name}
                        </span>
                        <span className="text-zinc-500" data-notr>
                          [{r.level}]
                        </span>
                        {r.inClan && <span className="text-xs text-zinc-500">already in a clan</span>}
                        <span className="ml-auto flex gap-2">
                          <Btn onClick={() => run({ action: "approve", name: r.name })} disabled={busy || r.inClan} tone="go" className="px-3 py-0.5 text-sm">
                            ✓ Accept
                          </Btn>
                          <Btn onClick={() => run({ action: "reject", name: r.name })} disabled={busy} tone="danger" className="px-3 py-0.5 text-sm">
                            ✕ Decline
                          </Btn>
                        </span>
                      </div>
                    ))}
                  </div>

                  <TextsEditor key={`${d.clan.description}|${d.clan.rules}`} description={d.clan.description} rules={d.clan.rules} busy={busy} run={run} />

                  <div className="flex flex-col gap-1">
                    <p className="text-xs tracking-wide text-zinc-500 uppercase">Invite a hero</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <HeroNameField value={invite} onChange={setInvite} placeholder="hero's name" max={24} className="w-56" />
                      <Btn onClick={() => run({ action: "invite", name: invite }).then((ok) => ok && setInvite(""))} disabled={busy || !invite.trim()} className="px-3 py-1">
                        Invite
                      </Btn>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <p className="text-xs tracking-wide text-zinc-500 uppercase">Members</p>
                    {d.clan.members
                      .filter((m) => !m.me)
                      .map((m) => (
                        <div key={m.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span data-notr className="text-sky-300">
                            {m.name}
                          </span>
                          <RankBadge rank={m.rank} />
                          {isLeader(d.rank) && m.rank === "member" && (
                            <Act onClick={() => run({ action: "promote", name: m.name })} disabled={busy}>
                              make deputy
                            </Act>
                          )}
                          {isLeader(d.rank) && m.rank === "officer" && (
                            <Act onClick={() => run({ action: "demote", name: m.name })} disabled={busy}>
                              make member
                            </Act>
                          )}
                          {isLeader(d.rank) &&
                            (leadTo === m.name ? (
                              <Btn onClick={() => run({ action: "lead", name: m.name }).then(() => setLeadTo(null))} disabled={busy} tone="gold" className="px-2 py-0.5 text-sm">
                                Yes, make leader
                              </Btn>
                            ) : (
                              <Act onClick={() => setLeadTo(m.name)} disabled={busy}>
                                👑 make leader
                              </Act>
                            ))}
                          {mayKick(d.rank, m.rank) && (
                            <Act onClick={() => run({ action: "kick", name: m.name })} disabled={busy}>
                              ✕ remove
                            </Act>
                          )}
                        </div>
                      ))}
                    {d.clan.members.length === 1 && <p className="text-sm text-zinc-600">No one else yet.</p>}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <p className="text-xs tracking-wide text-zinc-500 uppercase">Treasury</p>
            <div className="flex flex-wrap items-center gap-3">
              <Input value={gold} onChange={(v) => setGold(v.replace(/\D/g, "").slice(0, 7))} placeholder="gold" max={7} width="w-24" />
              <Act onClick={() => run({ action: "deposit", gold: n }).then((ok) => ok && setGold(""))} disabled={busy || n < 1 || n > c.gold}>
                » Put into the treasury
              </Act>
              {isLeader(d.rank) && (
                <Act onClick={() => run({ action: "withdraw", gold: n }).then((ok) => ok && setGold(""))} disabled={busy || n < 1 || n > d.clan.treasury}>
                  » Take from the treasury
                </Act>
              )}
            </div>
          </div>
          <p className="text-xs text-zinc-500">
            Heal a clanmate who stands on your tile with your healing spell. The leader names deputies; the leader and deputies accept new heroes, invite and remove.
          </p>
          <Divider />
          <ClanCastles data={castles.data} />
          <Divider />
          <ChatRoom room="clan" hero={c.name} busy={busy} act={act} />
          <Divider />
          {isLeader(d.rank) ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {d.clan.members.length === 1 ? (
                <Act onClick={() => run({ action: "leave" })} disabled={busy}>
                  » Leave and close the clan
                </Act>
              ) : (
                <span className="text-zinc-500">To leave, first make someone else the leader.</span>
              )}
              <span className="text-zinc-500">Disband: type</span>
              <Input value={confirm} onChange={setConfirm} placeholder={d.clan.tag} max={CLAN.tagMax} width="w-20" />
              <Btn onClick={() => run({ action: "disband", confirm: confirm.toUpperCase() })} disabled={busy || confirm.toUpperCase() !== d.clan.tag} tone="danger" className="px-3 py-1">
                Disband
              </Btn>
            </div>
          ) : (
            <Act onClick={() => run({ action: "leave" })} disabled={busy}>
              » Leave the clan
            </Act>
          )}
        </>
      )}
      <Divider />
      <ClanRating top={d.top} asked={d.asked} onOpen={setOpen} />
    </div>
  );
}

export function ClanRating({ top, asked = [], onOpen }: { top: ClanData["top"]; asked?: string[]; onOpen?: (tag: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-bold">Clan rating</p>
      <p className="text-xs text-zinc-500">The members&apos; levels plus their arena wins.{onOpen && " Tap a clan to see who is in it."}</p>
      {top.length === 0 && <p className="text-zinc-500">No clans yet. Be the first!</p>}
      {top.map((t, i) => (
        <button
          key={t.tag}
          type="button"
          disabled={!onOpen}
          onClick={() => onOpen?.(t.tag)}
          className="flex flex-wrap items-baseline gap-x-1 rounded px-1 text-left enabled:hover:bg-zinc-900"
        >
          <span className="inline-block w-7 text-zinc-500">{i + 1}.</span>
          <ClanTag tag={t.tag} />
          <span data-notr className="text-sky-300 underline decoration-dotted underline-offset-2">
            {t.name}
          </span>{" "}
          <span className="text-zinc-500">
            · {t.members} {t.members === 1 ? "member" : "members"} · {t.score}
          </span>
          {asked.includes(t.tag) && <span className="text-xs text-amber-400">· request sent</span>}
        </button>
      ))}
    </div>
  );
}

/** Another clan as everyone sees it: leader, deputies, members, and a button to ask to join. */
function OtherClan({
  tag,
  busy,
  act,
  messages,
  onBack,
  onHero,
}: Pick<Props, "busy" | "act" | "messages"> & { tag: string; onBack: () => void; onHero: (name: string) => void }) {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["clan", "view", tag], queryFn: () => getJson<{ view: ClanView }>(`/api/clan?tag=${encodeURIComponent(tag)}`) });
  const { data: mine } = useQuery({ queryKey: ["clan"], queryFn: () => getJson<ClanData>("/api/clan") });
  const run = async (body: Record<string, unknown>) => {
    await act("/api/clan", body);
    queryClient.invalidateQueries({ queryKey: ["clan"] });
  };
  const v = q.data?.view;
  return (
    <div className="flex flex-col gap-3">
      {messages}
      {q.error && <p className="text-red-400">{q.error.message}</p>}
      {!v && !q.error && <p className="text-zinc-500">…</p>}
      {v && (
        <>
          <Banner
            tag={v.tag}
            name={v.name}
            chips={[
              <span key="r">★ <span>Rating</span> {v.score}</span>,
              <span key="m">
                👥 {v.members.length}
              </span>,
              ...(v.castles > 0 ? [<span key="c">🏰 {v.castles}</span>] : []),
              <span key="f">
                <span>Founded</span> <span data-notr>{new Date(v.founded).toLocaleDateString()}</span>
              </span>,
            ]}
          />
          <ClanTexts description={v.description} rules={v.rules} />
          <Roster members={v.members} onHero={onHero} />
          {v.mine ? (
            <p className="text-sm text-emerald-400">This is your clan.</p>
          ) : mine?.clan ? (
            <p className="text-sm text-zinc-500">You are in another clan. Leave it first to ask to join this one.</p>
          ) : v.asked ? (
            <div className="flex flex-col gap-1 rounded border border-amber-700 p-2">
              <p className="text-amber-300">⏳ Your request is waiting for the leader&apos;s answer.</p>
              <Act onClick={() => run({ action: "cancel_request", tag: v.tag })} disabled={busy}>
                » Take back the request
              </Act>
            </div>
          ) : (
            <>
              <Btn onClick={() => run({ action: "request", tag: v.tag })} disabled={busy} tone="go" className="w-full py-3">
                🛡 Ask to join
              </Btn>
              <p className="text-xs text-zinc-500">The leader and the deputies get a letter and answer under Info → Clan. A request waits {CLAN.inviteDays} days.</p>
            </>
          )}
        </>
      )}
      <Divider />
      <Act home={false} onClick={onBack}>
        « Clans
      </Act>
    </div>
  );
}

/** In the Guild Hall: found a clan. */
export function FoundClan({ c, busy, act }: Omit<Props, "messages">) {
  const { data, refresh } = useClan();
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  if (!data.data) return null;
  if (data.data.clan) {
    return (
      <p className="text-sm text-zinc-500">
        <span>Your clan:</span> <ClanTag tag={data.data.clan.tag} />
        <span data-notr>{data.data.clan.name}</span> <span>(see Info → Clan).</span>
      </p>
    );
  }
  const can = c.level >= CLAN.foundLevel && c.gold >= CLAN.foundPrice;
  return (
    <div className="flex flex-col gap-2 rounded border border-emerald-900 p-2">
      <p className="font-bold text-emerald-300">Found a clan</p>
      <p className="text-sm text-zinc-500">
        {CLAN.foundPrice.toLocaleString("en")} gold, from level {CLAN.foundLevel}. Any number of heroes; the tag ({CLAN.tagMin}–{CLAN.tagMax} Latin
        letters or digits) stands before every member&apos;s name.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Input value={name} onChange={setName} placeholder="clan name" max={CLAN.nameMax} />
        <Input value={tag} onChange={(v) => setTag(v.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="TAG" max={CLAN.tagMax} width="w-20" />
        <Btn
          onClick={async () => {
            if (await act("/api/clan", { action: "found", name, tag })) {
              setName("");
              setTag("");
            }
            refresh();
          }}
          disabled={busy || !can || name.trim().length < CLAN.nameMin || tag.length < CLAN.tagMin}
          tone="gold"
          className="px-3 py-1"
        >
          Found
        </Btn>
      </div>
      {!can && (
        <p className="text-xs text-zinc-500">
          {c.level < CLAN.foundLevel ? `You need level ${CLAN.foundLevel}.` : `You have ${c.gold.toLocaleString("en")} gold.`}
        </p>
      )}
    </div>
  );
}
