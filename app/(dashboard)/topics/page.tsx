import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRoadmap, slugifyTopic } from "@/lib/problems/roadmap";

export const dynamic = "force-dynamic";

export default async function TopicsPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active)
    return <div className="text-sm text-muted">No active sheet.</div>;
  const sections = await getRoadmap(active.id);

  return (
    <div className="max-w-5xl">
      <header className="mb-5 flex items-baseline justify-between gap-4 flex-wrap">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
          Topics
        </h1>
        <Link
          href="/roadmap"
          className="text-xs text-info hover:underline"
        >
          Switch to roadmap view →
        </Link>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sections.map((t, i) => (
          <Link
            key={t.topic}
            href={`/topics/${slugifyTopic(t.topic)}`}
            className="rounded-xl border border-border bg-panel p-4 hover:bg-white/[0.02] hover:border-zinc-700 transition group"
          >
            <div className="flex justify-between items-baseline gap-3">
              <h2 className="font-medium flex items-baseline gap-2 min-w-0">
                <span className="text-xs font-mono text-muted shrink-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="truncate">{t.topic}</span>
              </h2>
              <span className="text-sm text-muted shrink-0">
                {t.done}/{t.total} ·{" "}
                <span className="text-zinc-300">
                  {t.percentDone.toFixed(0)}%
                </span>
              </span>
            </div>
            <div className="h-1.5 mt-3 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-accent transition-[width] duration-500"
                style={{ width: `${t.percentDone}%` }}
              />
            </div>
            <p className="text-xs text-muted mt-3 flex gap-3">
              <span className="text-sky-300/80">{t.inProgress} doing</span>
              <span className="text-amber-300/80">{t.revisit} revisit</span>
              <span>{t.notStarted} todo</span>
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
