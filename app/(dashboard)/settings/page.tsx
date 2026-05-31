import { auth } from "@/lib/auth";
import { db } from "@/db";
import { notificationSettings, sheetSources, syncState } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { SettingsClient } from "@/components/settings-client";
import { PageHeadings } from "@/components/page-headings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) return null;
  const history = await db
    .select()
    .from(sheetSources)
    .where(eq(sheetSources.userId, session.user.id))
    .orderBy(desc(sheetSources.addedAt));
  const active = history.find((s) => s.isActive) ?? null;
  const [sync] = active
    ? await db
        .select()
        .from(syncState)
        .where(eq(syncState.sheetSourceId, active.id))
        .limit(1)
    : [];
  const [settings] = await db
    .select()
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, session.user.id))
    .limit(1);

  return (
    <div className="max-w-5xl lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-8">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mb-5">
          Settings
        </h1>
        <SettingsClient
          initialSheet={{
            active,
            history,
            sync: sync ?? null,
            serviceAccountEmail:
              process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? null,
          }}
          initialNotifications={
            settings ?? {
              userId: session.user.id,
              enabled: false,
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
            }
          }
          user={{
            email: session.user.email ?? "",
            name: session.user.name ?? "",
          }}
        />
      </div>

      <PageHeadings
        items={[
          { id: "account", label: "Account" },
          { id: "sheet-source", label: "Sheet source" },
          { id: "reminder", label: "Daily reminder" },
        ]}
      />
    </div>
  );
}
