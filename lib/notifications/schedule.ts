import { Client } from "@upstash/qstash";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notificationSettings } from "@/db/schema";

function getClient() {
  const token = process.env.QSTASH_TOKEN;
  if (!token) throw new Error("QSTASH_TOKEN not set");
  return new Client({ token });
}

/**
 * Compute a UTC cron expression equivalent to `HH:MM` in the given IANA timezone.
 * Uses Intl to determine the current offset; this is correct for fixed-offset
 * zones and *approximately* correct around DST transitions (off by 1h for a single day).
 * For India/Asia/Kolkata (no DST) this is exact.
 */
export function localTimeToUtcCron(time: string, tz: string): string {
  const [hStr, mStr] = time.split(":");
  const h = Number(hStr);
  const m = Number(mStr);

  // Build a Date for today's local-in-tz HH:MM and compute the UTC equivalent.
  const now = new Date();
  // We want: in zone `tz`, the wall-clock time is h:m. Find the UTC instant.
  const utc = wallTimeInZoneToUtc(now, tz, h, m);
  const uh = utc.getUTCHours();
  const um = utc.getUTCMinutes();
  return `${um} ${uh} * * *`;
}

function wallTimeInZoneToUtc(
  dayHint: Date,
  tz: string,
  hour: number,
  minute: number,
): Date {
  // Start with a guess: take the date components in tz, then assemble a UTC date.
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dayHint);
  const [y, mo, d] = ymd.split("-").map(Number);
  let guess = new Date(Date.UTC(y, mo - 1, d, hour, minute));
  // Adjust by the tz offset at `guess`
  for (let i = 0; i < 2; i++) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(guess);
    const get = (t: string) =>
      Number(parts.find((p) => p.type === t)?.value ?? 0);
    const wallH = get("hour") % 24;
    const wallM = get("minute");
    const deltaMin = (hour - wallH) * 60 + (minute - wallM);
    if (deltaMin === 0) break;
    guess = new Date(guess.getTime() + deltaMin * 60_000);
  }
  return guess;
}

export async function provisionDailyEmailSchedule(userId: string) {
  const [s] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, userId))
    .limit(1);
  if (!s) throw new Error("settings not found");

  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL not set");
  const endpoint = `${appUrl}/api/cron/send-email?user=${encodeURIComponent(userId)}`;

  const client = getClient();

  // Tear down every existing schedule for this user first; we recreate from
  // scratch so the stored ids always match the current set of send times.
  const existingIds = s.qstashScheduleIds ?? [];
  for (const id of existingIds) {
    try {
      await client.schedules.delete(id);
    } catch {
      // ignore — already gone
    }
  }

  // A schedule is needed if EITHER channel (email or push) is on; the cron
  // endpoint decides per-request which channels to actually fire.
  if (!s.enabled && !s.pushEnabled) {
    if (existingIds.length) {
      await db
        .update(notificationSettings)
        .set({ qstashScheduleIds: [], updatedAt: new Date() })
        .where(eq(notificationSettings.userId, userId));
    }
    return { ok: true, scheduleIds: [], crons: [] };
  }

  // De-duplicate times so we never create two schedules for the same minute.
  const times = Array.from(new Set(s.sendTimes ?? [])).sort();
  const crons = times.map((t) => localTimeToUtcCron(t, s.timezone));

  const scheduleIds: string[] = [];
  for (const cron of crons) {
    const created = await client.schedules.create({
      destination: endpoint,
      cron,
    });
    scheduleIds.push(created.scheduleId);
  }

  await db
    .update(notificationSettings)
    .set({ qstashScheduleIds: scheduleIds, updatedAt: new Date() })
    .where(eq(notificationSettings.userId, userId));

  return { ok: true, scheduleIds, crons };
}

export async function provisionSyncSchedule() {
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL not set");
  const client = getClient();
  // Idempotent: if a schedule for this destination already exists, leave it.
  const all = await client.schedules.list();
  const dest = `${appUrl}/api/cron/sync-sheet`;
  if (all.some((s) => s.destination === dest)) return { ok: true, existing: true };
  const created = await client.schedules.create({
    destination: dest,
    cron: "*/15 * * * *",
  });
  return { ok: true, scheduleId: created.scheduleId };
}

export async function provisionLeetcodeIndexSchedule() {
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL not set");
  const client = getClient();
  const all = await client.schedules.list();
  const dest = `${appUrl}/api/cron/refresh-leetcode-index`;
  if (all.some((s) => s.destination === dest)) return { ok: true, existing: true };
  const created = await client.schedules.create({
    destination: dest,
    cron: "0 4 * * 1", // Mondays 04:00 UTC
  });
  return { ok: true, scheduleId: created.scheduleId };
}
