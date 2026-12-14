import { isSameOrigin, jsonError } from "@/server/auth/request";
import { playerForPrivy, verifyIdentityToken } from "@/server/auth/privy";
import { startSession } from "@/server/auth/session";

// POST /api/auth/privy — signs in with a Privy identity token (wallet, email or social login).
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("bad request", 400);
  }
  const { idToken } = (body ?? {}) as Record<string, unknown>;
  if (typeof idToken !== "string" || idToken.length > 20_000) return jsonError("bad request", 400);

  let who: Awaited<ReturnType<typeof verifyIdentityToken>>;
  try {
    who = await verifyIdentityToken(idToken);
  } catch {
    return jsonError("sign-in check failed, try again", 401);
  }
  // The game wallet is made right after the first login; the browser asks again once it is there.
  if (!who.gameAddress) return jsonError("wallet pending", 409);

  const player = await playerForPrivy({ privyId: who.privyId, gameAddress: who.gameAddress, wallets: who.wallets });
  await startSession(player.id);
  return Response.json({ ok: true, gameAddress: player.gameAddress });
}
