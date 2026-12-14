// Privy app settings shared by the browser and the server. The app ID is public.
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "cmxn5daub00jv0gjs7k4vmoep";

/** Privy publishes the public keys that sign its tokens here. */
export const privyJwksUrl = (appId = PRIVY_APP_ID) => `https://auth.privy.io/api/v1/apps/${appId}/jwks.json`;

type LinkedAccount = { type?: unknown; address?: unknown; chain_type?: unknown; wallet_client_type?: unknown };

/**
 * From the accounts linked to a Privy user: their own in-game wallet (made by Privy)
 * and any outside wallets they signed in with. Addresses are lowercase.
 */
export function pickAccounts(linked: unknown): { gameAddress: string | null; wallets: string[] } {
  const list = Array.isArray(linked) ? (linked as LinkedAccount[]) : [];
  const evm = list.filter(
    (a) => a && a.type === "wallet" && (a.chain_type === "ethereum" || a.chain_type === undefined) && typeof a.address === "string" && /^0x[0-9a-fA-F]{40}$/.test(a.address),
  );
  const game = evm.find((a) => a.wallet_client_type === "privy");
  return {
    gameAddress: game ? (game.address as string).toLowerCase() : null,
    wallets: evm.filter((a) => a.wallet_client_type !== "privy").map((a) => (a.address as string).toLowerCase()),
  };
}
