import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRoadmap, slugifyTopic } from "@/lib/problems/roadmap";
import { PageHeader } from "@/components/ui/page-header";
import { SpotlightCard } from "@/components/ui/react-bits";

export const dynamic = "force-dynamic";

export default async function TopicsPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active)
    return <div className="text-sm text-muted">No active sheet.</div>;
  const sections = await getRoadmap(active.id);

  return (
    <div>
      <PageHeader
        eyebrow="Library"
        title="Topics"
        description="Browse progress and patterns topic by topic."
        actions={
          <Link href="/roadmap" className="text-xs text-info hover:underline">
            Switch to roadmap view →
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {sections.map((t, i) => (
          <Link key={t.topic} href={`/topics/${slugifyTopic(t.topic)}`}>
            <SpotlightCard className="h-full transition hover:border-accent/35">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="flex min-w-0 items-baseline gap-2 font-medium">
                  <span className="shrink-0 font-mono text-xs text-muted">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate">{t.topic}</span>
                </h2>
                <span className="shrink-0 text-sm text-muted">
                  {t.done}/{t.total} ·{" "}
                  <span className="text-zinc-300">
                    {t.percentDone.toFixed(0)}%
                  </span>
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full bg-accent transition-[width] duration-500"
                  style={{ width: `${t.percentDone}%` }}
                />
              </div>
              <p className="mt-3 flex gap-3 text-xs text-muted">
                <span className="text-info/80">{t.inProgress} doing</span>
                <span className="text-amber-300/80">{t.revisit} revisit</span>
                <span>{t.notStarted} todo</span>
              </p>
            </SpotlightCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
