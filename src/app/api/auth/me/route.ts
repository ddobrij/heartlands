import { db } from "@/server/db/client";
import { getCurrentPlayer } from "@/server/auth/session";

// GET /api/auth/me — who is logged in in this browser (if anyone).
export async function GET() {
  const player = await getCurrentPlayer();
  const players = await db.player.count({ where: { walletAddress: { startsWith: "0x" } } });
  if (!player) {
    return Response.json({ loggedIn: false, players });
  }
  return Response.json({
    loggedIn: true,
    address: player.walletAddress,
    gameAddress: player.gameAddress,
    players,
  });
}
