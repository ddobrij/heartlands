import "server-only";
import { isDisplayKey } from "@/content/display";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { loadAction } from "./load";
import { loadView } from "./view";

/** POST /api/display — { hidden: DisplayKey[] }: what the hero wants hidden. */
export async function setDisplay(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  const hidden = body.hidden;
  if (!Array.isArray(hidden) || hidden.length > 50 || !hidden.every(isDisplayKey)) return jsonError("Unknown option.", 400);
  await db.character.update({ where: { id: character.id }, data: { hiddenUi: [...new Set(hidden)] } });
  return Response.json({ character: await loadView(character.id), log: ["Display options saved."] });
}
