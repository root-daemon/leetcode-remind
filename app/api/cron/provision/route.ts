import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  provisionLeetcodeIndexSchedule,
  provisionSyncSchedule,
} from "@/lib/notifications/schedule";

/**
 * One-shot provisioning of the two app-wide QStash schedules (15-min sheet sync,
 * weekly LeetCode index refresh). Idempotent. Triggered from the Settings UI.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const sync = await provisionSyncSchedule();
    const lc = await provisionLeetcodeIndexSchedule();
    return NextResponse.json({ ok: true, sync, leetcode: lc });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: (e as Error).message },
      { status: 500 },
    );
  }
}
