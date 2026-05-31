import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { notificationSettings, pushSubscriptions } from "@/db/schema";
import { provisionDailyEmailSchedule } from "@/lib/notifications/schedule";

export const dynamic = "force-dynamic";

const schema = z.object({ endpoint: z.string().url() });

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "validation_error" }, { status: 400 });

  const userId = session.user.id;

  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.userId, userId),
        eq(pushSubscriptions.endpoint, parsed.data.endpoint),
      ),
    );

  // If this was the user's last subscription, turn the push channel off.
  const remaining = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId))
    .limit(1);

  if (remaining.length === 0) {
    await db
      .update(notificationSettings)
      .set({ pushEnabled: false, updatedAt: new Date() })
      .where(eq(notificationSettings.userId, userId));
  }

  let schedule;
  try {
    schedule = await provisionDailyEmailSchedule(userId);
  } catch (e) {
    schedule = { ok: false, error: (e as Error).message };
  }

  return NextResponse.json({ ok: true, schedule });
}
