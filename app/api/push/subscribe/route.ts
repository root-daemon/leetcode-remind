import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { notificationSettings, pushSubscriptions } from "@/db/schema";
import { provisionDailyEmailSchedule } from "@/lib/notifications/schedule";

export const dynamic = "force-dynamic";

const subSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = subSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "validation_error", issues: parsed.error.flatten() },
      { status: 400 },
    );

  const userId = session.user.id;
  const userAgent = req.headers.get("user-agent");

  // Upsert keyed on the (unique) endpoint, so re-subscribing the same browser
  // refreshes its keys/owner instead of creating duplicates.
  await db
    .insert(pushSubscriptions)
    .values({
      userId,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        userAgent,
      },
    });

  await db
    .insert(notificationSettings)
    .values({ userId, pushEnabled: true, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: notificationSettings.userId,
      set: { pushEnabled: true, updatedAt: new Date() },
    });

  let schedule;
  try {
    schedule = await provisionDailyEmailSchedule(userId);
  } catch (e) {
    schedule = { ok: false, error: (e as Error).message };
  }

  return NextResponse.json({ ok: true, schedule });
}
