import { z } from "zod";
import { auth } from "@/lib/auth";
import { getTodayData } from "@/lib/study/today";
import {
  completeAssignmentItem,
  equipCompanionItem,
  purchaseCompanionItem,
  rerollAssignmentItem,
  updateCompanion,
  updateStudyGoal,
} from "@/lib/study/mutations";

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("complete"),
    itemId: z.number().int().positive(),
    rating: z.enum(["again", "hard", "good"]).optional(),
  }),
  z.object({
    action: z.literal("reroll"),
    itemId: z.number().int().positive(),
    reason: z.string().trim().min(2).max(120),
  }),
  z.object({
    action: z.literal("goal"),
    targetDate: z.string().date().optional(),
    dailyNewTarget: z.number().int().min(1).max(20).optional(),
    maxDailyNew: z.number().int().min(1).max(20).optional(),
  }),
  z.object({
    action: z.literal("companion"),
    name: z.string().trim().min(1).max(24).optional(),
    coat: z.enum(["cream", "black-tan", "charcoal"]).optional(),
  }),
  z.object({ action: z.literal("purchase"), itemKey: z.string().min(1) }),
  z.object({ action: z.literal("equip"), itemKey: z.string().min(1) }),
]);

export async function GET() {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await getTodayData(session.user.id));
}
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "validation_error", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const userId = session.user.id;
  const input = parsed.data;
  let result:
    | { ok: true; [key: string]: unknown }
    | { ok: false; error: string; code: number };
  if (input.action === "complete") {
    result = await completeAssignmentItem(userId, input.itemId, input.rating);
  } else if (input.action === "reroll") {
    result = await rerollAssignmentItem(userId, input.itemId, input.reason);
  } else if (input.action === "goal") {
    const today = await getTodayData(userId);
    if (!today) return Response.json({ error: "no_sheet" }, { status: 409 });
    result = await updateStudyGoal(
      userId,
      {
        targetDate: input.targetDate,
        dailyNewTarget: input.dailyNewTarget,
        maxDailyNew: input.maxDailyNew,
      },
      today.progress.remaining,
      today.today,
    );
  } else if (input.action === "companion") {
    result = await updateCompanion(userId, input);
  } else if (input.action === "purchase") {
    result = await purchaseCompanionItem(userId, input.itemKey);
  } else {
    result = await equipCompanionItem(userId, input.itemKey);
  }
  if (!result.ok) return Response.json(result, { status: result.code });
  return Response.json({ ...result, data: await getTodayData(userId) });
}
