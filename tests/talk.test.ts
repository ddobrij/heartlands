import { describe, expect, it } from "vitest";
import { cleanText, isForumSection, waitSeconds } from "@/server/game/talk";

describe("text", () => {
  it("trims and squeezes blank lines", () => {
    expect(cleanText("  hi\r\n\n\n\nthere  ", 100)).toEqual({ ok: true, text: "hi\n\nthere" });
  });

  it("rejects empty, too long and non-text", () => {
    expect(cleanText("   ", 10).ok).toBe(false);
    expect(cleanText("x".repeat(11), 10).ok).toBe(false);
    expect(cleanText(42, 10).ok).toBe(false);
  });

  it("drops control characters", () => {
    expect(cleanText("a\u0000b\u0007c", 10)).toEqual({ ok: true, text: "abc" });
  });
});

describe("limits", () => {
  it("counts the wait", () => {
    const t = new Date("2026-12-10T12:00:00Z");
    expect(waitSeconds(null, t, 10)).toBe(0);
    expect(waitSeconds(new Date(t.getTime() - 4000), t, 10)).toBe(6);
    expect(waitSeconds(new Date(t.getTime() - 11000), t, 10)).toBe(0);
  });

  it("knows the sections", () => {
    expect(isForumSection("trade")).toBe(true);
    expect(isForumSection("constructor")).toBe(false);
  });
});
