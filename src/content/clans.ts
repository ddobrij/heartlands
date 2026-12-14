// Clans: bands of heroes with a short tag, ranks, a treasury and their own chat.
// Our own numbers. Founded in any Guild Hall.

export const CLAN = {
  /** Founding a clan costs this much gold (paid in the Guild Hall). */
  foundPrice: 150_000,
  /** A founder must be at least this level. */
  foundLevel: 10,
  /** No limit on how many heroes a clan has. Description and rules, written by the leader and deputies: */
  descriptionMax: 500,
  rulesMax: 1500,
  nameMin: 3,
  nameMax: 24,
  tagMin: 2,
  tagMax: 4,
  /** An invitation or a request to join waits this many days, then it is gone. */
  inviteDays: 7,
};

export type ClanRank = "leader" | "officer" | "member";
export const CLAN_RANKS: ClanRank[] = ["leader", "officer", "member"];
export const RANK_LABEL: Record<ClanRank, string> = { leader: "Leader", officer: "Deputy", member: "Member" };

export const isClanRank = (v: unknown): v is ClanRank => typeof v === "string" && (CLAN_RANKS as string[]).includes(v);
export const rankOf = (v: string): ClanRank => (isClanRank(v) ? v : "member");

/** What each rank may do. Everyone may talk, deposit gold, heal clanmates and leave. */
export function mayInvite(rank: ClanRank) {
  return rank === "leader" || rank === "officer";
}
/** Officers may remove members; the leader may remove anyone but themself. */
export function mayKick(actor: ClanRank, target: ClanRank) {
  if (actor === "leader") return target !== "leader";
  return actor === "officer" && target === "member";
}
/** Only the leader names officers, hands over the clan, takes gold from the treasury and disbands it. */
export const isLeader = (rank: ClanRank) => rank === "leader";

/** A clan name: letters, digits, spaces, ' and -; trimmed. Null with a reason when not allowed. */
export function cleanClanName(input: unknown): { ok: true; name: string } | { ok: false; reason: string } {
  if (typeof input !== "string") return { ok: false, reason: "Name your clan." };
  const name = input.trim().replace(/\s+/g, " ");
  if (name.length < CLAN.nameMin || name.length > CLAN.nameMax) {
    return { ok: false, reason: `A clan name has ${CLAN.nameMin} to ${CLAN.nameMax} letters.` };
  }
  if (!/^[\p{L}\p{N}][\p{L}\p{N} '-]*$/u.test(name)) return { ok: false, reason: "Use only letters, digits, spaces, ' and -." };
  return { ok: true, name };
}

/** A clan tag: 2–4 Latin letters or digits, kept in capitals. */
export function cleanClanTag(input: unknown): { ok: true; tag: string } | { ok: false; reason: string } {
  if (typeof input !== "string") return { ok: false, reason: "Choose a tag." };
  const tag = input.trim().toUpperCase();
  if (!/^[A-Z0-9]+$/.test(tag) || tag.length < CLAN.tagMin || tag.length > CLAN.tagMax) {
    return { ok: false, reason: `A tag has ${CLAN.tagMin} to ${CLAN.tagMax} Latin letters or digits, like DRG.` };
  }
  return { ok: true, tag };
}

/** Clan rating: the members' levels plus their arena wins. */
export function clanScore(members: { level: number; arenaWins: number }[]) {
  return members.reduce((sum, m) => sum + m.level + m.arenaWins, 0);
}

/** The chat room of a clan. */
export const clanRoom = (clanId: string) => `clan:${clanId}`;
