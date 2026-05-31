import webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getActiveSheetForUser, getOverallStats, getStreak } from "./stats";

let vapidConfigured = false;

function configureVapid() {
  if (vapidConfigured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:noreply@example.com";
  if (!publicKey || !privateKey)
    throw new Error("NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set");
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
};

/**
 * Build a short daily push payload from the user's current stats.
 * Falls back gracefully if there's no active sheet.
 */
export async function buildDailyPushPayload(
  userId: string,
): Promise<PushPayload> {
  const appUrl = process.env.APP_URL ?? "/";
  const active = await getActiveSheetForUser(userId);
  if (!active) {
    return {
      title: "DSA Tracker",
      body: "Time to revise — open your tracker.",
      url: appUrl,
      tag: "dsa-daily",
    };
  }
  const [overall, streak] = await Promise.all([
    getOverallStats(active.id),
    getStreak(userId),
  ]);
  const bits = [`${overall.done}/${overall.total} done`];
  if (overall.revisit > 0) bits.push(`${overall.revisit} to revisit`);
  if (streak > 0) bits.push(`🔥 ${streak}-day streak`);
  return {
    title: "Time to revise 👋",
    body: bits.join(" · "),
    url: appUrl,
    tag: "dsa-daily",
  };
}

/**
 * Send a Web Push notification to every subscription belonging to `userId`.
 * Dead subscriptions (410 Gone / 404) are pruned. Returns a small summary.
 */
export async function sendDailyPush(userId: string, payload?: PushPayload) {
  configureVapid();

  const subs = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));

  if (subs.length === 0) return { sent: 0, pruned: 0, total: 0 };

  const body = JSON.stringify(payload ?? (await buildDailyPushPayload(userId)));

  const stale: number[] = [];
  let sent = 0;

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth },
          },
          body,
        );
        sent++;
      } catch (e) {
        const statusCode = (e as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) stale.push(s.id);
        // Other errors (network, 5xx) are swallowed; the next run retries.
      }
    }),
  );

  if (stale.length > 0) {
    await db
      .delete(pushSubscriptions)
      .where(inArray(pushSubscriptions.id, stale));
  }

  return { sent, pruned: stale.length, total: subs.length };
}
