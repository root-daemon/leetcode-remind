import { auth } from "@/lib/auth";
import {
  getActiveSheetForUser,
  getNextUpProblems,
  getOverallStats,
  getRevisitProblems,
  getStreak,
  getTopicStats,
} from "@/lib/notifications/stats";
import { leetcodeUrl } from "@/lib/leetcode/url";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const [overall, topics, revisit, nextUp, streak] = await Promise.all([
    getOverallStats(active.id),
    getTopicStats(active.id),
    getRevisitProblems(active.id, 8),
    getNextUpProblems(active.id, 8),
    getStreak(session.user.id),
  ]);

  return (
    <div className="max-w-6xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted mt-1">
          {active.sheetTitle} · {active.trackerTabName}
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <StatCard
          label="Done"
          value={`${overall.done}/${overall.total}`}
          sub={`${overall.percentDone.toFixed(1)}%`}
          accent="#22c55e"
        />
        <StatCard label="In Progress" value={overall.inProgress.toString()} />
        <StatCard
          label="Revisit"
          value={overall.revisit.toString()}
          accent="#f59e0b"
        />
        <StatCard label="Streak" value={`🔥 ${streak}`} />
      </section>

      <section className="rounded-xl border border-border bg-panel p-5">
        <h2 className="text-sm font-medium tracking-tight mb-3">
          Per-topic progress (weakest first)
        </h2>
        <div className="space-y-2">
          {topics.map((t) => (
            <div key={t.topic} className="text-sm">
              <div className="flex justify-between text-zinc-300">
                <span>{t.topic}</span>
                <span className="text-muted">
                  {t.done}/{t.total} · {t.percentDone.toFixed(0)}%
                </span>
              </div>
              <div className="h-1.5 mt-1 bg-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent"
                  style={{ width: `${t.percentDone}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ProblemListCard title="Revisit today" rows={revisit} accent="#f59e0b" />
        <ProblemListCard title="Next up" rows={nextUp} accent="#3b82f6" />
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-panel p-4">
      <div className="text-xs text-muted">{label}</div>
      <div
        className="text-2xl font-semibold mt-1"
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

function ProblemListCard({
  title,
  rows,
  accent,
}: {
  title: string;
  rows: {
    id: number;
    question: string;
    topic: string | null;
    difficulty: string | null;
    leetcodeSlug: string | null;
  }[];
  accent: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-panel p-5">
      <h2 className="text-sm font-medium tracking-tight mb-3" style={{ color: accent }}>
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {rows.map((p) => {
            const url = leetcodeUrl(p.leetcodeSlug);
            return (
              <li key={p.id} className="flex justify-between gap-3">
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-info hover:underline truncate"
                  >
                    {p.question}
                  </a>
                ) : (
                  <span className="truncate">{p.question}</span>
                )}
                <span className="text-xs text-muted shrink-0">
                  {p.topic} · {p.difficulty ?? "—"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NoSheet() {
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">No sheet linked</h1>
      <p className="text-sm text-muted mt-2">
        Set a Google Sheet source in{" "}
        <Link href="/settings" className="text-info hover:underline">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
