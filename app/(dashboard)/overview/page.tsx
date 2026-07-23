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
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { BentoGrid, BentoGridItem } from "@/components/ui/aceternity";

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
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <PageHeader
          eyebrow="Progress"
          title="Overview"
          description={`${active.sheetTitle ?? "Sheet"} · ${active.trackerTabName}`}
          actions={
            <Link href="/roadmap" className="shrink-0 text-xs text-info hover:underline">
              Open roadmap →
            </Link>
          }
        />

        <section id="accountability" className="scroll-mt-20">
          <AccountabilityCard
            summary={accountability}
            chartData={accountabilityChart}
          />
        </section>

        <section id="stats" className="scroll-mt-20">
          <BentoGrid className="md:auto-rows-[10rem] md:grid-cols-4">
            <BentoGridItem
              className="md:col-span-1"
              title={`${overall.done}/${overall.total}`}
              description={`${overall.percentDone.toFixed(1)}% done`}
              header={<div className="text-xs text-muted">Done</div>}
            />
            <BentoGridItem
              className="md:col-span-1"
              title={overall.inProgress.toString()}
              description="Currently solving"
              header={<div className="text-xs text-info">In Progress</div>}
            />
            <BentoGridItem
              className="md:col-span-1"
              title={overall.revisit.toString()}
              description="Need another pass"
              header={<div className="text-xs text-warn">Revisit</div>}
            />
            <Link href="/calendar" className="block md:col-span-1">
              <BentoGridItem
                title={`${streak}`}
                description="days · view calendar"
                header={<div className="text-xs text-accent">Streak</div>}
              />
            </Link>
          </BentoGrid>
        </section>

        <section id="progress" className="scroll-mt-20">
          <Panel className="p-4 sm:p-5">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium tracking-tight">
                Progress over time
              </h2>
              <Link
                href="/insights"
                className="shrink-0 text-xs text-info hover:underline"
              >
                More insights →
              </Link>
            </div>
            <div className="h-48 sm:h-56">
              <ProgressLineChart data={progress} />
            </div>
          </Panel>
        </section>

        <section id="per-topic" className="scroll-mt-20">
          <Panel className="p-4 sm:p-5">
            <div className="mb-3 flex items-baseline justify-between">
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
                  className="group block"
                >
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="truncate text-zinc-200 group-hover:text-white">
                      {t.topic}
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {t.done}/{t.total} ·{" "}
                      <span className="text-zinc-300">
                        {t.percentDone.toFixed(0)}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full bg-accent transition-[width] duration-500"
                      style={{ width: `${t.percentDone}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </Panel>
        </section>

        <section
          id="revisit"
          className="grid scroll-mt-20 grid-cols-1 gap-3 lg:grid-cols-2"
        >
          <ProblemListCard
            title="Revisit today"
            rows={revisit}
            accent="#f59e0b"
          />
          <div id="next-up" className="scroll-mt-20">
            <ProblemListCard title="Next up" rows={nextUp} accent="#38bdf8" />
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
    <div className={`rounded-2xl border bg-panel/90 p-4 sm:p-5 ${tone}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider">
            {summary.status}
          </div>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100 sm:text-xl">
            Finish all {summary.total} by {formatDate(summary.targetDate)}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {summary.unfinished} unfinished · {summary.daysLeft} days left ·{" "}
            {summary.requiredPerDay}/day required
          </p>
        </div>
        <div className="grid min-w-full grid-cols-3 gap-2 text-center sm:min-w-[22rem]">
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
    <Panel className="p-4 sm:p-5">
      <h2
        className="mb-3 text-sm font-medium tracking-tight"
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
                      className="block truncate text-zinc-100 hover:text-info hover:underline"
                    >
                      {p.question}
                    </a>
                  ) : (
                    <span className="block truncate">{p.question}</span>
                  )}
                  <p className="truncate text-[11px] text-muted">{p.topic}</p>
                </div>
                <DifficultyChip value={p.difficulty} />
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function NoSheet() {
  return (
    <div className="max-w-xl">
      <PageHeader
        title="No sheet linked"
        description="Set a Google Sheet source in Settings."
      />
      <Link href="/settings" className="text-sm text-info hover:underline">
        Open Settings →
      </Link>
    </div>
  );
}
