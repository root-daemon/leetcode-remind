import Link from "next/link";
import { auth } from "@/lib/auth";
import { getTodayData } from "@/lib/study/today";
import { TodayClient } from "@/components/today-client";
import { Panel } from "@/components/ui/panel";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user) return null;
  const data = await getTodayData(session.user.id);
  if (!data) {
    return (
      <Panel className="max-w-xl p-6">
        <h1 className="text-xl font-semibold">Your trail needs a problem source</h1>
        <p className="mt-2 text-sm text-muted">
          Link a Google Sheet before the daily scheduler can build today’s route.
        </p>
        <Link
          href="/settings"
          className="mt-4 inline-block text-sm text-info hover:underline"
        >
          Open Settings →
        </Link>
      </Panel>
    );
  }
  return <TodayClient initial={JSON.parse(JSON.stringify(data))} />;
}
