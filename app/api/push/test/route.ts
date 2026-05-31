import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { sendDailyPush } from "@/lib/notifications/push";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    const result = await sendDailyPush(session.user.id, {
      title: "DSA Tracker — test 🔔",
      body: "If you can see this, push notifications are working.",
      url: process.env.APP_URL ?? "/",
      tag: "dsa-test",
    });
    if (result.total === 0)
      return NextResponse.json(
        { error: "no_subscriptions" },
        { status: 400 },
      );
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
