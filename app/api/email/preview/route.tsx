import { NextResponse } from "next/server";
import { render } from "@react-email/components";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { notificationLog, notificationSettings, users } from "@/db/schema";
import { buildEmailData, sendDailyEmail } from "@/lib/notifications/send";
import { DailyEmail } from "@/lib/notifications/render";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return new Response("unauthorized", { status: 401 });
  const userId = session.user.id;

  const params = new URL(req.url).searchParams;

  // Render a saved historical snapshot if ?id= is provided
  const histId = params.get("id");
  if (histId) {
    const id = Number(histId);
    if (!Number.isFinite(id))
      return new Response("invalid id", { status: 400 });
    const [row] = await db
      .select()
      .from(notificationLog)
      .where(
        and(eq(notificationLog.id, id), eq(notificationLog.userId, userId)),
      )
      .limit(1);
    if (!row) return new Response("not found", { status: 404 });
    return new Response(row.htmlSnapshot, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return new Response("user not found", { status: 404 });

  const [settings] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, userId))
    .limit(1);
  const effectiveSettings = settings ?? defaultSettings(userId);

  if (params.get("send") === "1") {
    const r = await sendDailyEmail(user, effectiveSettings);
    return NextResponse.json({ ok: !r.error, ...r });
  }

  const data = await buildEmailData(user, effectiveSettings);
  if (!data) return new Response("no_active_sheet", { status: 400 });
  const html = await render(<DailyEmail {...data} />);
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function defaultSettings(userId: string) {
  return {
    userId,
    enabled: true,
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
    updatedAt: new Date(),
  } as const;
}
