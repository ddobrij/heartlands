"use client";

// Clans: your clan (members, ranks, treasury, chat), invitations, the clan rating,
// and the form to found a clan in the Guild Hall.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CLAN, RANK_LABEL, isLeader, mayInvite, mayKick, type ClanRank } from "@/content/clans";
import { SPELLS, type SpellKey } from "@/content/spells";
import { getJson } from "./lib/api";
import { ChatRoom, type Props } from "./city";
import { Act, Btn, ClanTag, Divider } from "./ui";
import { ClanCastles, type CastlesData } from "./castle";

export type ClanData = {
  clan: {
    id: string;
    name: string;
    tag: string;
    treasury: number;
    score: number;
    members: { name: string; level: number; rank: ClanRank; online: boolean; here: boolean; hp: number; maxHp: number; me: boolean }[];
  } | null;
  rank: ClanRank;
  invites: { clanId: string; name: string; tag: string }[];
  top: { name: string; tag: string; members: number; score: number }[];
  heal: SpellKey | null;
};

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
  const data = useQuery({ queryKey: ["clan"], queryFn: () => getJson<ClanData>("/api/clan"), refetchInterval: 20_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["clan"] });
  return { data, refresh };
}

/** Communication → Clan. */
export function ClanPage({ c, busy, act, messages }: Props) {
  const { data, refresh } = useClan();
  const castles = useQuery({ queryKey: ["castles"], queryFn: () => getJson<CastlesData>("/api/castle"), refetchInterval: 60_000 });
  const [invite, setInvite] = useState("");
  const [gold, setGold] = useState("");
  const [confirm, setConfirm] = useState("");
  const [leadTo, setLeadTo] = useState<string | null>(null);
  const run = async (body: Record<string, unknown>) => {
    const ok = await act("/api/clan", body);
    refresh();
    return ok;
  };
  const d = data.data;
  const n = Number(gold);

  if (data.error) return <p className="text-red-400">{data.error.message}</p>;
  if (!d) return <p className="text-zinc-500">…</p>;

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
            Found your own clan in any Guild Hall: {CLAN.foundPrice.toLocaleString("en")} gold, from level {CLAN.foundLevel}. Or ask a clan leader for an invitation.
          </p>
        </>
      ) : (
        <>
          <h2 className="font-bold">
            <ClanTag tag={d.clan.tag} />
            <span data-notr>{d.clan.name}</span>
          </h2>
          <p className="text-sm text-zinc-400">
            <span>Your rank:</span> <span className="text-amber-300">{RANK_LABEL[d.rank]}</span>{" "}
            <span>
              · Treasury: {d.clan.treasury.toLocaleString("en")} gold · Rating: {d.clan.score} · Members: {d.clan.members.length}/{CLAN.maxMembers}
            </span>
          </p>
          <div className="flex flex-col gap-1">
            {d.clan.members.map((m) => (
              <div key={m.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className={m.online ? "text-emerald-400" : "text-zinc-600"}>●</span>
                <span className={m.me ? "text-amber-200" : "text-sky-300"}>{m.name}</span>
                <span className="text-zinc-500">
                  [{m.level}] · {RANK_LABEL[m.rank]}
                  {m.here && ` · here, ♥ ${m.hp}/${m.maxHp}`}
                </span>
                {m.here && d.heal && m.hp < m.maxHp && (
                  <Btn onClick={() => run({ action: "heal", name: m.name })} disabled={busy} tone="go" className="px-2 py-0.5 text-sm">
                    ✚ {SPELLS[d.heal].name}
                  </Btn>
                )}
                {!m.me && isLeader(d.rank) && m.rank === "member" && (
                  <Act onClick={() => run({ action: "promote", name: m.name })} disabled={busy}>
                    officer
                  </Act>
                )}
                {!m.me && isLeader(d.rank) && m.rank === "officer" && (
                  <Act onClick={() => run({ action: "demote", name: m.name })} disabled={busy}>
                    member
                  </Act>
                )}
                {!m.me && isLeader(d.rank) &&
                  (leadTo === m.name ? (
                    <Btn onClick={() => run({ action: "lead", name: m.name }).then(() => setLeadTo(null))} disabled={busy} tone="gold" className="px-2 py-0.5 text-sm">
                      Yes, make leader
                    </Btn>
                  ) : (
                    <Act onClick={() => setLeadTo(m.name)} disabled={busy}>
                      make leader
                    </Act>
                  ))}
                {!m.me && mayKick(d.rank, m.rank) && (
                  <Act onClick={() => run({ action: "kick", name: m.name })} disabled={busy}>
                    remove
                  </Act>
                )}
              </div>
            ))}
          </div>
          {mayInvite(d.rank) && (
            <div className="flex flex-wrap items-center gap-3">
              <Input value={invite} onChange={setInvite} placeholder="hero's name" max={24} />
              <Btn onClick={() => run({ action: "invite", name: invite }).then((ok) => ok && setInvite(""))} disabled={busy || !invite.trim()} className="px-3 py-1">
                Invite
              </Btn>
            </div>
          )}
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
          <p className="text-xs text-zinc-500">
            Heal a clanmate who stands on your tile with your healing spell. The leader names officers; the leader and officers invite and remove.
          </p>
          <Divider />
          <ClanCastles data={castles.data} />
          <Divider />
          <ChatRoom room="clan" busy={busy} act={act} />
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
      <ClanRating top={d.top} />
    </div>
  );
}

export function ClanRating({ top }: { top: ClanData["top"] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="font-bold">Clan rating</p>
      <p className="text-xs text-zinc-500">The members&apos; levels plus their arena wins.</p>
      {top.length === 0 && <p className="text-zinc-500">No clans yet. Be the first!</p>}
      {top.map((t, i) => (
        <p key={t.tag}>
          <span className="inline-block w-7 text-zinc-500">{i + 1}.</span>
          <ClanTag tag={t.tag} />
          <span data-notr>{t.name}</span> <span className="text-zinc-500">
            · {t.members} {t.members === 1 ? "member" : "members"} · {t.score}
          </span>
        </p>
      ))}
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
        <span data-notr>{data.data.clan.name}</span> <span>(see Communication → Clan).</span>
      </p>
    );
  }
  const can = c.level >= CLAN.foundLevel && c.gold >= CLAN.foundPrice;
  return (
    <div className="flex flex-col gap-2 rounded border border-emerald-900 p-2">
      <p className="font-bold text-emerald-300">Found a clan</p>
      <p className="text-sm text-zinc-500">
        {CLAN.foundPrice.toLocaleString("en")} gold, from level {CLAN.foundLevel}. Up to {CLAN.maxMembers} heroes; the tag ({CLAN.tagMin}–{CLAN.tagMax} Latin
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
