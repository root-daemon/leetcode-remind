import Link from "next/link";
import { auth } from "@/lib/auth";
import {
  getActiveSheetForUser,
  getNextUpProblems,
  getOverallStats,
  getRevisitProblems,
  getStreak,
  getTopicStats,
} from "@/lib/notifications/stats";
import { getCumulativeProgress } from "@/lib/notifications/analytics";
import { leetcodeUrl } from "@/lib/leetcode/url";
import { DifficultyChip } from "@/components/chips";
import { slugifyTopic } from "@/lib/problems/roadmap";
import { PageHeadings } from "@/components/page-headings";
import { ProgressLineChart } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const [overall, topics, revisit, nextUp, streak, progress] =
    await Promise.all([
      getOverallStats(active.id),
      getTopicStats(active.id),
      getRevisitProblems(active.id, 8),
      getNextUpProblems(active.id, 8),
      getStreak(session.user.id),
      getCumulativeProgress(session.user.id, active.id, 90),
    ]);

  return (
    <div className="max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-8">
      <div className="space-y-6 min-w-0">
        <header className="flex items-baseline justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Overview
            </h1>
            <p className="text-sm text-muted mt-1">
              {active.sheetTitle} ·{" "}
              <span className="text-zinc-400">{active.trackerTabName}</span>
            </p>
          </div>
          <Link
            href="/roadmap"
            className="text-xs text-info hover:underline shrink-0"
          >
            Open roadmap →
          </Link>
        </header>

        <section
          id="stats"
          className="grid grid-cols-2 md:grid-cols-4 gap-3 scroll-mt-20"
        >
          <StatCard
            label="Done"
            value={`${overall.done}/${overall.total}`}
            sub={`${overall.percentDone.toFixed(1)}%`}
            accent="#22c55e"
          />
          <StatCard
            label="In Progress"
            value={overall.inProgress.toString()}
            accent="#3b82f6"
          />
          <StatCard
            label="Revisit"
            value={overall.revisit.toString()}
            accent="#f59e0b"
          />
          <Link href="/calendar" className="block">
            <StatCard
              label="Streak"
              value={`🔥 ${streak}`}
              sub="days · view calendar"
            />
          </Link>
        </section>

        <section
          id="progress"
          className="rounded-xl border border-border bg-panel p-4 sm:p-5 scroll-mt-20"
        >
          <div className="flex items-baseline justify-between mb-3 gap-3">
            <h2 className="text-sm font-medium tracking-tight">
              Progress over time
            </h2>
            <Link
              href="/insights"
              className="text-xs text-info hover:underline shrink-0"
            >
              More insights →
            </Link>
          </div>
          <div className="h-48 sm:h-56">
            <ProgressLineChart data={progress} />
          </div>
        </section>

        <section
          id="per-topic"
          className="rounded-xl border border-border bg-panel p-4 sm:p-5 scroll-mt-20"
        >
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-medium tracking-tight">
              Per-topic progress
            </h2>
            <span className="text-xs text-muted">weakest first</span>
          </div>
          <div className="space-y-2.5">
            {topics.map((t) => (
              <Link
                key={t.topic}
                href={`/topics/${slugifyTopic(t.topic)}`}
                className="block group"
              >
                <div className="flex justify-between text-sm gap-3">
                  <span className="text-zinc-200 group-hover:text-white truncate">
                    {t.topic}
                  </span>
                  <span className="text-muted text-xs shrink-0">
                    {t.done}/{t.total} ·{" "}
                    <span className="text-zinc-300">
                      {t.percentDone.toFixed(0)}%
                    </span>
                  </span>
                </div>
                <div className="h-1.5 mt-1 bg-border rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent transition-[width] duration-500"
                    style={{ width: `${t.percentDone}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section
          id="revisit"
          className="grid grid-cols-1 lg:grid-cols-2 gap-3 scroll-mt-20"
        >
          <ProblemListCard
            title="Revisit today"
            rows={revisit}
            accent="#f59e0b"
          />
          <div id="next-up" className="scroll-mt-20">
            <ProblemListCard title="Next up" rows={nextUp} accent="#3b82f6" />
          </div>
        </section>
      </div>

      <PageHeadings
        items={[
          { id: "stats", label: "Stats" },
          { id: "progress", label: "Progress" },
          { id: "per-topic", label: "Per-topic" },
          { id: "revisit", label: "Revisit today" },
          { id: "next-up", label: "Next up" },
        ]}
      />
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
        className="text-xl sm:text-2xl font-semibold mt-1"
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
    <div className="rounded-xl border border-border bg-panel p-4 sm:p-5">
      <h2
        className="text-sm font-medium tracking-tight mb-3"
        style={{ color: accent }}
      >
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((p) => {
            const url = leetcodeUrl(p.leetcodeSlug);
            return (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-zinc-100 hover:text-info hover:underline truncate block"
                    >
                      {p.question}
                    </a>
                  ) : (
                    <span className="truncate block">{p.question}</span>
                  )}
                  <p className="text-[11px] text-muted truncate">{p.topic}</p>
                </div>
                <DifficultyChip value={p.difficulty} />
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
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
        No sheet linked
      </h1>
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
