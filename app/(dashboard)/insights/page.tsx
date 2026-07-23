import Link from "next/link";
import { auth } from "@/lib/auth";
import {
  getActiveSheetForUser,
  getOverallStats,
  getTopicStats,
} from "@/lib/notifications/stats";
import {
  getCumulativeProgress,
  getDifficultyStats,
} from "@/lib/notifications/analytics";
import { getCalendarData } from "@/lib/streak/calendar";
import { PageHeadings } from "@/components/page-headings";
import {
  ActivityBarChart,
  DifficultyDonut,
  ProgressLineChart,
  StatusDonut,
  TopicStatusBars,
} from "@/components/charts";
import {
  getAccountabilitySummary,
  type AccountabilitySummary,
} from "@/lib/accountability";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const [progress, overall, difficulty, calendar, topics] = await Promise.all([
    getCumulativeProgress(session.user.id, active.id, 90),
    getOverallStats(active.id),
    getDifficultyStats(active.id),
    getCalendarData(session.user.id, 30),
    getTopicStats(active.id),
  ]);
  const accountability = await getAccountabilitySummary(session.user.id, overall);

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <header>
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-accent">
            Progress
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Insights
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Visualize your progress over time and across topics ·{" "}
            <span className="text-zinc-400">{active.trackerTabName}</span>
          </p>
        </header>

        <section id="progress" className="scroll-mt-20">
          <ChartCard
            title="Progress over time"
            sub="cumulative problems done · last 90 days"
          >
            <div className="h-64">
              <ProgressLineChart data={progress} />
            </div>
          </ChartCard>
        </section>

        <section id="accountability" className="scroll-mt-20">
          <AccountabilityAudit summary={accountability} />
        </section>

        <section
          id="distribution"
          className="grid grid-cols-1 md:grid-cols-2 gap-3 scroll-mt-20"
        >
          <ChartCard title="Status distribution" sub="all problems">
            <div className="h-64">
              <StatusDonut
                done={overall.done}
                inProgress={overall.inProgress}
                revisit={overall.revisit}
                notStarted={overall.notStarted}
              />
            </div>
          </ChartCard>
          <ChartCard title="Difficulty breakdown" sub="count by difficulty">
            <div className="h-64">
              <DifficultyDonut data={difficulty} />
            </div>
          </ChartCard>
        </section>

        <section id="activity" className="scroll-mt-20">
          <ChartCard
            title="Daily activity"
            sub={`status changes per day · last ${calendar.days.length} days`}
          >
            <div className="h-56">
              <ActivityBarChart days={calendar.days} />
            </div>
          </ChartCard>
        </section>

        <section id="topics" className="scroll-mt-20">
          <ChartCard title="Per-topic status" sub="weakest first">
            <div style={{ height: Math.max(220, topics.length * 34 + 48) }}>
              <TopicStatusBars topics={topics} />
            </div>
          </ChartCard>
        </section>
      </div>

      <PageHeadings
        items={[
          { id: "progress", label: "Progress" },
          { id: "accountability", label: "Accountability" },
          { id: "distribution", label: "Distribution" },
          { id: "activity", label: "Daily activity" },
          { id: "topics", label: "Per-topic" },
        ]}
      />
    </div>
  );
}

function AccountabilityAudit({
  summary,
}: {
  summary: AccountabilitySummary;
}) {
  const gap =
    summary.inactivityDays == null
      ? "No Done events"
      : `${summary.inactivityDays}d gap`;

  return (
    <ChartCard
      title="Accountability"
      sub={`Done-only · ${summary.requiredPerDay}/day until ${formatDate(summary.targetDate)}`}
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <AuditStat label="Status" value={summary.status} />
        <AuditStat label="Active days" value={summary.activeDaysLast30.toString()} />
        <AuditStat label="Missed days" value={summary.missedDaysLast30.toString()} />
        <AuditStat label="Best run" value={`${summary.bestRunLast30}d`} />
      </div>
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {summary.days.map((day) => (
          <div
            key={day.date}
            title={`${day.date} · ${day.done} Done`}
            className={`h-9 min-w-7 rounded border text-[10px] flex items-center justify-center ${
              day.done > 0
                ? "border-accent/40 bg-accent/20 text-accent"
                : "border-danger/25 bg-danger/10 text-danger"
            }`}
          >
            {day.done}
          </div>
        ))}
      </div>
      <div className="mt-3 text-sm text-muted">
        {gap} · {summary.todayDone} Done today · {summary.todayRemaining} still
        needed today · {summary.debt} behind target
      </div>
    </ChartCard>
  );
}

function AuditStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-sm font-semibold text-zinc-100 truncate">{value}</div>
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

function ChartCard({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-panel/80 p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">{title}</h2>
        {sub && <span className="shrink-0 text-xs text-muted">{sub}</span>}
      </div>
      {children}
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
