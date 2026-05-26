import { NextResponse } from "next/server";
import { db } from "@/db";
import { notificationSettings, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sendDailyEmail } from "@/lib/notifications/send";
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
  if (!settings?.enabled)
    return NextResponse.json({ ok: false, skipped: "disabled" });
  const result = await sendDailyEmail(u, settings);
  return NextResponse.json({ ok: true, ...result });
}

export const GET = POST;
