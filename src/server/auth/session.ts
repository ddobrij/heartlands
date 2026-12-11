import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/server/db/client";

export const SESSION_COOKIE = "hl_session";
const SESSION_DAYS = 30;

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET is missing or too short (see .env.example)");
  }
  return secret;
}

/** We store only an HMAC of the token, never the token itself. */
export function hashSessionToken(token: string, secret = sessionSecret()) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

/** Creates a session for the player and sets the login cookie. */
export async function startSession(playerId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await db.session.create({
    data: { tokenHash: hashSessionToken(token), playerId, expiresAt },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true, // page scripts cannot read it
    secure: process.env.NODE_ENV === "production", // HTTPS only online
    sameSite: "lax", // not sent on cross-site POSTs
    path: "/",
    expires: expiresAt,
  });
}

/** Returns the logged-in player, or null. */
export async function getCurrentPlayer() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { player: true },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  return session.player;
}

/** Logs out: deletes the session and the cookie. */
export async function endSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({
      where: { tokenHash: hashSessionToken(token) },
    });
  }
  cookieStore.delete(SESSION_COOKIE);
}
