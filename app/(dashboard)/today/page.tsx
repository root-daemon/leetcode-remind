import Link from "next/link";
import { auth } from "@/lib/auth";
import { getTodayData } from "@/lib/study/today";
import { TodayClient } from "@/components/today-client";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user) return null;
  const data = await getTodayData(session.user.id);
  if (!data) {
    return <div className="max-w-xl rounded-xl border border-border bg-panel p-6"><h1 className="text-xl font-semibold">Your trail needs a problem source</h1><p className="mt-2 text-sm text-muted">Link a Google Sheet before the daily scheduler can build today’s route.</p><Link href="/settings" className="mt-4 inline-block text-sm text-sky-300 hover:underline">Open Settings →</Link></div>;
  }
  return <TodayClient initial={JSON.parse(JSON.stringify(data))} />;
}
