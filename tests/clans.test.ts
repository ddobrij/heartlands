import { describe, expect, it } from "vitest";
import { clanRoom, clanScore, cleanClanName, cleanClanTag, isLeader, mayInvite, mayKick, rankOf } from "@/content/clans";

describe("clans", () => {
  it("tags are 2–4 Latin letters or digits, kept in capitals", () => {
    expect(cleanClanTag("drg")).toEqual({ ok: true, tag: "DRG" });
    expect(cleanClanTag("A1")).toEqual({ ok: true, tag: "A1" });
    expect(cleanClanTag("X").ok).toBe(false);
    expect(cleanClanTag("TOOLONG").ok).toBe(false);
    expect(cleanClanTag("ДРГ").ok).toBe(false);
    expect(cleanClanTag("A B").ok).toBe(false);
  });

  it("names are 3–24 letters, digits, spaces, ' and -", () => {
    expect(cleanClanName("  Night   Wolves ")).toEqual({ ok: true, name: "Night Wolves" });
    expect(cleanClanName("Ночные Волки").ok).toBe(true);
    expect(cleanClanName("ab").ok).toBe(false);
    expect(cleanClanName("<script>").ok).toBe(false);
    expect(cleanClanName("x".repeat(25)).ok).toBe(false);
  });

  it("ranks decide who may do what", () => {
    expect(mayInvite("leader")).toBe(true);
    expect(mayInvite("officer")).toBe(true);
    expect(mayInvite("member")).toBe(false);
    expect(mayKick("leader", "officer")).toBe(true);
    expect(mayKick("leader", "leader")).toBe(false);
    expect(mayKick("officer", "member")).toBe(true);
    expect(mayKick("officer", "officer")).toBe(false);
    expect(mayKick("member", "member")).toBe(false);
    expect(isLeader("leader")).toBe(true);
    expect(rankOf("nonsense")).toBe("member");
  });

  it("rating sums levels and arena wins; each clan has its own chat room", () => {
    expect(clanScore([{ level: 10, arenaWins: 3 }, { level: 5, arenaWins: 0 }])).toBe(18);
    expect(clanRoom("abc")).toBe("clan:abc");
  });
});
