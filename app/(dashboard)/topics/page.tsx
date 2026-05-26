import Link from "next/link";
import { auth } from "@/lib/auth";
import {
  getActiveSheetForUser,
  getTopicStats,
} from "@/lib/notifications/stats";

export const dynamic = "force-dynamic";

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default async function TopicsPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <div className="text-sm text-muted">No active sheet.</div>;
  const topics = await getTopicStats(active.id);

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight mb-5">Topics</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {topics.map((t) => (
          <Link
            key={t.topic}
            href={`/topics/${slugify(t.topic)}`}
            className="rounded-xl border border-border bg-panel p-4 hover:bg-white/[0.02] transition"
          >
            <div className="flex justify-between items-baseline">
              <h2 className="font-medium">{t.topic}</h2>
              <span className="text-sm text-muted">
                {t.done}/{t.total} · {t.percentDone.toFixed(0)}%
              </span>
            </div>
            <div className="h-1.5 mt-3 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-accent"
                style={{ width: `${t.percentDone}%` }}
              />
            </div>
            <p className="text-xs text-muted mt-3">
              {t.inProgress} in progress · {t.revisit} to revisit ·{" "}
              {t.notStarted} not started
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
