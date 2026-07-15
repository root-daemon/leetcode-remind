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
import {
  AccountabilityProgressChart,
  ProgressLineChart,
} from "@/components/charts";
import {
  buildAccountabilityChartData,
  getAccountabilitySummary,
  type AccountabilityChartPoint,
  type AccountabilitySummary,
} from "@/lib/accountability";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const overall = await getOverallStats(active.id);
  const [topics, revisit, nextUp, streak, progress, accountability] =
    await Promise.all([
      getTopicStats(active.id),
      getRevisitProblems(active.id, 8),
      getNextUpProblems(active.id, 8),
      getStreak(session.user.id),
      getCumulativeProgress(session.user.id, active.id, 90),
      getAccountabilitySummary(session.user.id, overall),
    ]);
  const accountabilityChart = buildAccountabilityChartData(
    accountability,
    progress,
  );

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

        <section id="accountability" className="scroll-mt-20">
          <AccountabilityCard
            summary={accountability}
            chartData={accountabilityChart}
          />
        </section>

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
          { id: "accountability", label: "Accountability" },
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

function AccountabilityCard({
  summary,
  chartData,
}: {
  summary: AccountabilitySummary;
  chartData: AccountabilityChartPoint[];
}) {
  const tone =
    summary.status === "ON TRACK"
      ? "border-accent/40 text-accent"
      : summary.status === "DEADLINE MISSED"
        ? "border-danger/50 text-danger"
        : "border-warn/50 text-warn";
  const gap =
    summary.inactivityDays == null
      ? "No Done activity in the last 30 days"
      : summary.inactivityDays === 0
        ? "Done activity logged today"
        : `${summary.inactivityDays} day${summary.inactivityDays === 1 ? "" : "s"} since last Done`;

  return (
    <div className={`rounded-xl border bg-panel p-4 sm:p-5 ${tone}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider">
            {summary.status}
          </div>
          <h2 className="mt-1 text-lg sm:text-xl font-semibold tracking-tight text-zinc-100">
            Finish all {summary.total} by {formatDate(summary.targetDate)}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {summary.unfinished} unfinished · {summary.daysLeft} days left ·{" "}
            {summary.requiredPerDay}/day required
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center min-w-full sm:min-w-[22rem]">
          <Metric label="Done" value={`${summary.done}/${summary.total}`} />
          <Metric
            label="Behind"
            value={summary.debt > 0 ? summary.debt.toString() : "0"}
          />
          <Metric label="Today left" value={summary.todayRemaining.toString()} />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
        <AccountabilityLine label="Gap" value={gap} />
        <AccountabilityLine
          label="Expected now"
          value={`${summary.expectedDoneByToday}/${summary.total}`}
        />
        <AccountabilityLine
          label="Today"
          value={`${summary.todayDone} Done · ${summary.todayRemaining} left`}
        />
      </div>
      <div className="mt-5 border-t border-border pt-4 text-zinc-100">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium">Progress vs target</h3>
          <span className="text-xs text-muted">
            {summary.debt} behind · {summary.requiredPerDay}/day to catch up
          </span>
        </div>
        <div className="mt-3 h-52 sm:h-60">
          <AccountabilityProgressChart
            data={chartData}
            total={summary.total}
            debt={summary.debt}
            requiredPerDay={summary.requiredPerDay}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          <span><span className="text-accent">━</span> Actual</span>
          <span><span className="text-warn">━</span> Original target</span>
          <span><span className="text-info">┄</span> Catch-up path</span>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-lg font-semibold text-zinc-100">{value}</div>
    </div>
  );
}

function AccountabilityLine({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg bg-bg/70 px-3 py-2">
      <span className="text-muted">{label}: </span>
      <span className="text-zinc-100">{value}</span>
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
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
