import { generateSiweNonce } from "viem/siwe";
import { db } from "@/server/db/client";
import { isSameOrigin, jsonError } from "@/server/auth/request";

const NONCE_MINUTES = 10;

// POST /api/auth/nonce — gives the browser a fresh one-time code to sign.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);

  const now = new Date();
  // Housekeeping: drop expired codes so the table stays small.
  await db.authNonce.deleteMany({ where: { expiresAt: { lt: now } } });

  const nonce = generateSiweNonce();
  await db.authNonce.create({
    data: {
      nonce,
      expiresAt: new Date(now.getTime() + NONCE_MINUTES * 60_000),
    },
  });
  return Response.json({ ok: true, nonce });
}
