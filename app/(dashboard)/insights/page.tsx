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

  return (
    <div className="max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_11rem] lg:gap-8">
      <div className="space-y-6 min-w-0">
        <header>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Insights
          </h1>
          <p className="text-sm text-muted mt-1">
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
          { id: "distribution", label: "Distribution" },
          { id: "activity", label: "Daily activity" },
          { id: "topics", label: "Per-topic" },
        ]}
      />
    </div>
  );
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
    <div className="rounded-xl border border-border bg-panel p-4 sm:p-5">
      <div className="flex items-baseline justify-between mb-3 gap-3">
        <h2 className="text-sm font-medium tracking-tight">{title}</h2>
        {sub && <span className="text-xs text-muted shrink-0">{sub}</span>}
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
