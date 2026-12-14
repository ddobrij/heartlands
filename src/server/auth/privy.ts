import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { PRIVY_APP_ID, pickAccounts, privyJwksUrl } from "@/lib/privy";
import { db } from "@/server/db/client";

const jwks = createRemoteJWKSet(new URL(privyJwksUrl()));

/**
 * Checks a Privy identity token (signed by Privy, made for our app, not expired)
 * and returns who it is: the Privy user id, their game wallet and outside wallets.
 */
export async function verifyIdentityToken(token: string) {
  const { payload } = await jwtVerify(token, jwks, { issuer: "privy.io", audience: PRIVY_APP_ID, algorithms: ["ES256"] });
  if (typeof payload.sub !== "string" || !payload.sub.startsWith("did:privy:")) throw new Error("bad token subject");
  let linked: unknown = [];
  try {
    linked = typeof payload.linked_accounts === "string" ? JSON.parse(payload.linked_accounts) : [];
  } catch {
    linked = [];
  }
  return { privyId: payload.sub, ...pickAccounts(linked) };
}

/**
 * Finds the player for a Privy login, or makes a new one:
 * 1. someone who already signed in through Privy;
 * 2. an older player who signed in with one of these wallets before;
 * 3. otherwise a new player, known by their outside wallet or their game address.
 */
export async function playerForPrivy(who: { privyId: string; gameAddress: string; wallets: string[] }) {
  const now = new Date();
  const known =
    (await db.player.findUnique({ where: { privyId: who.privyId } })) ??
    (await db.player.findFirst({ where: { privyId: null, walletAddress: { in: [...who.wallets, who.gameAddress] } }, orderBy: { createdAt: "asc" } }));
  if (known) {
    return db.player.update({
      where: { id: known.id },
      data: { privyId: who.privyId, gameAddress: known.gameAddress ?? who.gameAddress, lastSeenAt: now },
    });
  }
  return db.player.create({
    data: { walletAddress: who.wallets[0] ?? who.gameAddress, privyId: who.privyId, gameAddress: who.gameAddress },
  });
}
