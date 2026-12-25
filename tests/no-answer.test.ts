import { afterEach, describe, expect, it, vi } from "vitest";
import { NoAnswer, getJson, postJson } from "@/app/lib/api";
import { ES } from "@/lib/i18n/es";
import { RU } from "@/lib/i18n/ru";

afterEach(() => vi.unstubAllGlobals());

describe("when no answer comes from the server", () => {
  it("the player reads our words, not the browser's, in every language", async () => {
    const fetch = vi.fn(async () => Promise.reject(new TypeError("Load failed")));
    vi.stubGlobal("fetch", fetch);
    for (const ask of [() => getJson("/api/x"), () => postJson("/api/x", {})]) {
      const err = await ask().catch((e: unknown) => e);
      expect(err).toBeInstanceOf(NoAnswer);
      const words = (err as Error).message;
      expect(words).not.toContain("Load failed");
      expect(RU[words]).toBeTruthy();
      expect(ES[words]).toBeTruthy();
    }
    // An action is never sent twice by itself.
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("a refusal of the server keeps its own words", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ error: "The door is locked." }, { status: 403 }));
    const err = await getJson("/api/x").catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(NoAnswer);
    expect((err as Error).message).toBe("The door is locked.");
  });
});
