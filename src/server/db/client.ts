import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// One shared database client. In development Next.js reloads code often,
// so we keep the client on globalThis to avoid opening many connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set (see .env.example)");
  }
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // The database may be waking up or far away: give transactions more room
    // than Prisma's 2 s default before giving up.
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
