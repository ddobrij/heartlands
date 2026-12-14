import { describe, expect, it } from "vitest";
import { pickAccounts } from "@/lib/privy";

describe("Privy linked accounts", () => {
  const game = { type: "wallet", address: "0xAbC0000000000000000000000000000000000001", chain_type: "ethereum", wallet_client_type: "privy" };
  const metamask = { type: "wallet", address: "0xDEF0000000000000000000000000000000000002", chain_type: "ethereum", wallet_client_type: "metamask" };
  it("finds the game wallet and outside wallets, lowercase", () => {
    expect(pickAccounts([game, metamask, { type: "email", address: "a@b.c" }])).toEqual({
      gameAddress: "0xabc0000000000000000000000000000000000001",
      wallets: ["0xdef0000000000000000000000000000000000002"],
    });
  });
  it("ignores Solana wallets, broken addresses and junk", () => {
    const sol = { type: "wallet", address: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", chain_type: "solana", wallet_client_type: "privy" };
    expect(pickAccounts([sol, { type: "wallet", address: "0x12", wallet_client_type: "privy" }])).toEqual({ gameAddress: null, wallets: [] });
    expect(pickAccounts("nope")).toEqual({ gameAddress: null, wallets: [] });
  });
});
