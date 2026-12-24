import "server-only";
import { currentTask, TUTORIAL, type TutorialEvent } from "@/content/tutorial";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { loadAction } from "./load";
import { loadView } from "./view";

/**
 * Call after an action succeeded. If it was the player's current guide task,
 * moves to the next one, gives the reward and returns lines for the log.
 */
export async function progressTutorial(characterId: string, event: TutorialEvent): Promise<string[]> {
  const fresh = await db.character.findUnique({ where: { id: characterId }, select: { tutorialStep: true } });
  if (!fresh) return [];
  const task = currentTask(fresh.tutorialStep);
  if (!task || task.event !== event) return [];

  const done = await db.$transaction(async (tx) => {
    const moved = await tx.character.updateMany({
      where: { id: characterId, tutorialStep: fresh.tutorialStep },
      data: { tutorialStep: { increment: 1 }, gold: { increment: task.reward.gold } },
    });
    if (moved.count !== 1) return false;
    for (const [item, quantity] of Object.entries(task.reward.items ?? {})) {
      await tx.inventoryItem.upsert({
        where: { characterId_item: { characterId, item } },
        create: { characterId, item, quantity },
        update: { quantity: { increment: quantity } },
      });
    }
    return true;
  });
  if (!done) return [];
  countGold(["earned", "guide", task.reward.gold]);

  const lines = [`Task done: ${task.title}! Reward: ${task.reward.gold} gold${task.reward.items ? " and a gift in your bag" : ""}.`];
  const next = currentTask(fresh.tutorialStep + 1);
  lines.push(next ? `Next task: ${next.title}.` : "You finished the newcomer's guide. The realm is yours!");
  return lines;
}

/** POST /api/tutorial — { action: "skip" } hides the guide. */
export async function tutorialAction(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  if (loaded.body.action !== "skip") return jsonError("Unknown action.", 400);
  await db.character.update({ where: { id: loaded.character.id }, data: { tutorialStep: TUTORIAL.length } });
  return Response.json({ character: await loadView(loaded.character.id), log: ["The guide is hidden."] });
}
