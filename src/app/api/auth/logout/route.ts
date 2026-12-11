import { isSameOrigin, jsonError } from "@/server/auth/request";
import { endSession } from "@/server/auth/session";

// POST /api/auth/logout — ends the session in this browser.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError("forbidden", 403);
  await endSession();
  return Response.json({ ok: true });
}
