import { render } from "@react-email/components";
import nodemailer from "nodemailer";
import { db } from "@/db";
import { notificationLog } from "@/db/schema";
import type {
  NotificationSettings as Settings,
  Problem,
} from "@/db/schema";
import {
  getActiveSheetForUser,
  getNextUpProblems,
  getOverallStats,
  getRevisitProblems,
  getStreak,
  getTopicStats,
} from "./stats";
import { DailyEmail, type EmailData } from "./render";
import { getAccountabilitySummary } from "@/lib/accountability";

type AppUser = { id: string; email: string; name?: string | null };

export async function buildEmailData(
  user: AppUser,
  settings: Settings,
): Promise<EmailData | null> {
  const active = await getActiveSheetForUser(user.id);
  if (!active) return null;
  const overall = await getOverallStats(active.id);
  const [topics, revisit, nextUp, streak, accountability] = await Promise.all([
    getTopicStats(active.id),
    getRevisitProblems(active.id, 5) as Promise<Problem[]>,
    getNextUpProblems(active.id, 5) as Promise<Problem[]>,
    getStreak(user.id),
    getAccountabilitySummary(user.id, overall),
  ]);
  return {
    appUrl: process.env.APP_URL ?? "https://example.com",
    greetingName: (user.name ?? user.email).split(" ")[0],
    date: new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: settings.timezone,
    }),
    overall,
    topics,
    revisit,
    nextUp,
    streak,
    accountability,
    blocks: settings.includeBlocks,
  };
}

function getTransport() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass)
    throw new Error("GMAIL_USER / GMAIL_APP_PASSWORD not set");
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

export async function sendDailyEmail(user: AppUser, settings: Settings) {
  const data = await buildEmailData(user, settings);
  if (!data) {
    return { skipped: "no_active_sheet" };
  }
  const html = await render(<DailyEmail {...data} />);
  const subject = `DSA · ${data.accountability.status} · ${data.accountability.unfinished} left · ${data.accountability.requiredPerDay}/day`;

  const fromName = process.env.GMAIL_FROM_NAME ?? "DSA Tracker";
  const fromUser = process.env.GMAIL_USER ?? "noreply@example.com";

  let error: string | null = null;
  try {
    const t = getTransport();
    await t.sendMail({
      from: `"${fromName}" <${fromUser}>`,
      to: user.email,
      subject,
      html,
    });
  } catch (e) {
    error = (e as Error).message;
  }

  await db.insert(notificationLog).values({
    userId: user.id,
    recipient: user.email,
    subject,
    htmlSnapshot: html,
    error,
  });

  return { error, subject };
}
