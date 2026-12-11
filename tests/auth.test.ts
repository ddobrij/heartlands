import { describe, expect, it, vi } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createSiweMessage } from "viem/siwe";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ db: {} })); // no real database in tests
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));

const { checkSignature, checkSiweMessage } = await import("@/server/auth/siwe");
const { allowedHosts, isSameOrigin } = await import("@/server/auth/request");
const { hashSessionToken } = await import("@/server/auth/session");

// A throwaway wallet that exists only in this test.
const account = privateKeyToAccount(generatePrivateKey());
const HOST = "game.example";

function makeMessage(overrides: Partial<Parameters<typeof createSiweMessage>[0]> = {}) {
  return createSiweMessage({
    domain: HOST,
    uri: `https://${HOST}`,
    address: account.address,
    chainId: 8453,
    nonce: "abcdefgh12345678",
    version: "1",
    issuedAt: new Date(),
    ...overrides,
  });
}

describe("SIWE message check", () => {
  it("accepts a fresh message for our site", () => {
    const res = checkSiweMessage(makeMessage(), { domains: [HOST] });
    expect(res).toMatchObject({ ok: true, address: account.address, chainId: 8453 });
  });

  it("rejects a message made for another site (phishing)", () => {
    const res = checkSiweMessage(
      makeMessage({ domain: "evil.example", uri: "https://evil.example" }),
      { domains: [HOST] },
    );
    expect(res.ok).toBe(false);
  });

  it("rejects a mismatched uri", () => {
    const res = checkSiweMessage(makeMessage({ uri: "https://evil.example" }), {
      domains: [HOST],
    });
    expect(res.ok).toBe(false);
  });

  it("rejects an old message", () => {
    const res = checkSiweMessage(
      makeMessage({ issuedAt: new Date(Date.now() - 60 * 60_000) }),
      { domains: [HOST] },
    );
    expect(res.ok).toBe(false);
  });

  it("rejects an unsupported network", () => {
    const res = checkSiweMessage(makeMessage({ chainId: 999999 }), { domains: [HOST] });
    expect(res.ok).toBe(false);
  });

  it("rejects garbage", () => {
    expect(checkSiweMessage("hello", { domains: [HOST] }).ok).toBe(false);
  });
});

describe("signature check", () => {
  it("accepts a real signature", async () => {
    const message = makeMessage();
    const signature = await account.signMessage({ message });
    expect(await checkSignature(message, signature, account.address, 8453)).toBe(true);
  });

  it("rejects a signature over a different message", async () => {
    const signature = await account.signMessage({ message: makeMessage() });
    const tampered = makeMessage({ nonce: "zzzzzzzz12345678" });
    // Use an unsupported chain so the test never goes to the network.
    expect(await checkSignature(tampered, signature, account.address, 1234)).toBe(false);
  });

  it("rejects someone else's address", async () => {
    const other = privateKeyToAccount(generatePrivateKey());
    const message = makeMessage();
    const signature = await account.signMessage({ message });
    expect(await checkSignature(message, signature, other.address, 1234)).toBe(false);
  });

  it("rejects a non-hex signature", async () => {
    expect(await checkSignature("x", "not-a-signature", account.address, 1234)).toBe(false);
  });
});

describe("request checks", () => {
  it("allows only configured hosts", () => {
    const hosts = allowedHosts({
      NODE_ENV: "production",
      VERCEL_PROJECT_PRODUCTION_URL: "dragons-game-omega.vercel.app",
    } as NodeJS.ProcessEnv);
    expect(hosts).toEqual(["dragons-game-omega.vercel.app"]);
  });

  it("blocks requests from other websites", () => {
    const hosts = ["dragons-game-omega.vercel.app"];
    const ours = new Request("https://x/api", {
      headers: { origin: "https://dragons-game-omega.vercel.app" },
    });
    const evil = new Request("https://x/api", { headers: { origin: "https://evil.example" } });
    const none = new Request("https://x/api");
    expect(isSameOrigin(ours, hosts)).toBe(true);
    expect(isSameOrigin(evil, hosts)).toBe(false);
    expect(isSameOrigin(none, hosts)).toBe(false);
  });

  it("hashes session tokens with the secret", () => {
    const secret = "s".repeat(40);
    expect(hashSessionToken("abc", secret)).toBe(hashSessionToken("abc", secret));
    expect(hashSessionToken("abc", secret)).not.toBe(hashSessionToken("abd", secret));
    expect(hashSessionToken("abc", secret)).not.toContain("abc");
  });
});
