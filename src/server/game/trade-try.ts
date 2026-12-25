import "server-only";
import { after } from "next/server";
import { db } from "@/server/db/client";

export type Try = { heroId: string; withId?: string; side: "seller" | "buyer" | "pawnshop"; skill: number; won: boolean };

/** Notes a try for +1 Trading (TradeTry). Written after the answer has gone out; if it fails, only the note is lost. */
export function noteTry(data: Try) {
  try {
    after(async () => {
      try {
        await db.tradeTry.create({ data });
      } catch (err) {
        console.error("trade try", data.heroId, data.side, err);
      }
    });
  } catch (err) {
    console.error("trade try", err);
  }
}
