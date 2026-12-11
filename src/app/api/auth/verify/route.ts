import { db } from "@/server/db/client";
import { allowedHosts, isSameOrigin, jsonError } from "@/server/auth/request";
import { startSession } from "@/server/auth/session";
import { checkSignature, checkSiweMessage } from "@/server/auth/siwe";

// POST /api/auth/verify — checks the signed message and logs the player in.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("bad request", 400);
  }
  const { message, signature } = (body ?? {}) as Record<string, unknown>;
  if (typeof message !== "string" || typeof signature !== "string") {
    return jsonError("bad request", 400);
  }

  // 1. The message text: our website, fresh, supported network.
  const check = checkSiweMessage(message, { domains: allowedHosts() });
  if (!check.ok) return jsonError(check.reason, 400);

  // 2. The one-time code: must exist, be unused and not expired.
  //    Marking it used in the same query means it works only once,
  //    even if two requests arrive at the same moment.
  const used = await db.authNonce.updateMany({
    where: { nonce: check.nonce, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (used.count !== 1) return jsonError("login code expired, try again", 400);

  // 3. The signature: the wallet really signed this exact message.
  const signed = await checkSignature(
    message,
    signature,
    check.address,
    check.chainId,
  );
  if (!signed) return jsonError("signature check failed", 401);

  // 4. Find or create the player and start a session.
  const walletAddress = check.address.toLowerCase();
  const player = await db.player.upsert({
    where: { walletAddress },
    create: { walletAddress },
    update: { lastSeenAt: new Date() },
  });
  await startSession(player.id);

  return Response.json({ ok: true, address: check.address });
}
