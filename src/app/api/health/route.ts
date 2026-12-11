import { connection } from "next/server";
import { db } from "@/server/db/client";

// GET /api/health — checks that the server can reach the database.
export async function GET() {
  await connection(); // always run at request time, never a cached copy
  try {
    const players = await db.player.count({ where: { walletAddress: { startsWith: "0x" } } });
    return Response.json({ ok: true, database: "connected", players });
  } catch (error) {
    console.error("Health check failed:", error);
    return Response.json(
      { ok: false, database: "unreachable" },
      { status: 503 },
    );
  }
}
