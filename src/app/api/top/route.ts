import { getCurrentPlayer } from "@/server/auth/session";
import { jsonError } from "@/server/auth/request";
import { db } from "@/server/db/client";

/** GET /api/top — the 20 strongest heroes. */
export async function GET() {
  const me = await getCurrentPlayer();
  if (!me) return jsonError("not logged in", 401);
  const top = await db.character.findMany({
    where: { player: { walletAddress: { startsWith: "0x" } } },
    orderBy: [{ level: "desc" }, { xp: "desc" }, { createdAt: "asc" }],
    take: 20,
    select: { name: true, level: true, xp: true, clan: { select: { tag: true } } },
  });
  return Response.json({ top: top.map(({ clan, ...t }) => ({ ...t, tag: clan?.tag ?? null })) });
}
