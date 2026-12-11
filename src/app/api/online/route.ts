import { getCurrentPlayer } from "@/server/auth/session";
import { jsonError } from "@/server/auth/request";
import { db } from "@/server/db/client";

const ONLINE_MINUTES = 15;

/** GET /api/online — heroes who did something in the last minutes. */
export async function GET() {
  const me = await getCurrentPlayer();
  if (!me) return jsonError("not logged in", 401);
  const online = await db.character.findMany({
    where: { updatedAt: { gte: new Date(Date.now() - ONLINE_MINUTES * 60_000) }, player: { walletAddress: { startsWith: "0x" } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: { name: true, level: true, updatedAt: true, clan: { select: { tag: true } } },
  });
  return Response.json({ online: online.map(({ clan, ...o }) => ({ ...o, tag: clan?.tag ?? null })), minutes: ONLINE_MINUTES });
}
