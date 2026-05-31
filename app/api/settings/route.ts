import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { notificationSettings } from "@/db/schema";
import { provisionDailyEmailSchedule } from "@/lib/notifications/schedule";

export async function GET() {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const [s] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, session.user.id))
    .limit(1);
  return NextResponse.json({
    settings: s ?? {
      userId: session.user.id,
      enabled: false,
      pushEnabled: false,
      sendTimes: ["08:00"],
      timezone: "Asia/Kolkata",
      includeBlocks: {
        overall: true,
        perTopic: true,
        revisit: true,
        nextUp: true,
        streak: true,
      },
      qstashScheduleIds: [],
    },
  });
}

const MAX_SEND_TIMES = 6;

const putSchema = z.object({
  enabled: z.boolean(),
  sendTimes: z
    .array(z.string().regex(/^\d{2}:\d{2}$/))
    .min(1)
    .max(MAX_SEND_TIMES)
    // de-duplicate and sort so the stored set is canonical
    .transform((times) => Array.from(new Set(times)).sort()),
  timezone: z.string(),
  includeBlocks: z.object({
    overall: z.boolean(),
    perTopic: z.boolean(),
    revisit: z.boolean(),
    nextUp: z.boolean(),
    streak: z.boolean(),
  }),
});

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = putSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "validation_error", issues: parsed.error.flatten() },
      { status: 400 },
    );
  await db
    .insert(notificationSettings)
    .values({
      userId: session.user.id,
      enabled: parsed.data.enabled,
      sendTimes: parsed.data.sendTimes,
      timezone: parsed.data.timezone,
      includeBlocks: parsed.data.includeBlocks,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: notificationSettings.userId,
      set: {
        enabled: parsed.data.enabled,
        sendTimes: parsed.data.sendTimes,
        timezone: parsed.data.timezone,
        includeBlocks: parsed.data.includeBlocks,
        updatedAt: new Date(),
      },
    });

  let schedule;
  try {
    schedule = await provisionDailyEmailSchedule(session.user.id);
  } catch (e) {
    schedule = { ok: false, error: (e as Error).message };
  }
  return NextResponse.json({ ok: true, schedule });
}
