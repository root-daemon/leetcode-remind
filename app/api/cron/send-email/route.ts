import { NextResponse } from "next/server";
import { db } from "@/db";
import { notificationSettings, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sendDailyEmail } from "@/lib/notifications/send";
import { sendDailyPush } from "@/lib/notifications/push";
import { verifyQstash } from "@/lib/qstash/verify";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = await verifyQstash(req);
  if (denied) return denied;
  const url = new URL(req.url);
  const userId = url.searchParams.get("user");
  if (!userId)
    return NextResponse.json({ error: "missing ?user=" }, { status: 400 });
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u)
    return NextResponse.json({ error: "user not found" }, { status: 404 });
  const [settings] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, userId))
    .limit(1);
  if (!settings || (!settings.enabled && !settings.pushEnabled))
    return NextResponse.json({ ok: false, skipped: "disabled" });

  // Fire email and push independently — one channel failing must not block the
  // other. settings is non-null here (guarded above).
  const [emailRes, pushRes] = await Promise.allSettled([
    settings.enabled
      ? sendDailyEmail(u, settings)
      : Promise.resolve({ skipped: "email_disabled" }),
    settings.pushEnabled
      ? sendDailyPush(userId)
      : Promise.resolve({ skipped: "push_disabled" }),
  ]);

  return NextResponse.json({
    ok: true,
    email:
      emailRes.status === "fulfilled"
        ? emailRes.value
        : { error: String(emailRes.reason) },
    push:
      pushRes.status === "fulfilled"
        ? pushRes.value
        : { error: String(pushRes.reason) },
  });
}

export const GET = POST;
