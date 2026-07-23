import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { problems } from "@/db/schema";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import {
  buildCoverageAudit,
  buildListCoverageAudits,
  type CoverageRow,
  type ListCoverageSummary,
  type TopicCoverageSummary,
} from "@/lib/canonical-lists/audit";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { SpotlightCard } from "@/components/ui/react-bits";

export const dynamic = "force-dynamic";

export default async function CoveragePage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const rows = await db
    .select()
    .from(problems)
    .where(eq(problems.sheetSourceId, active.id))
    .orderBy(asc(problems.sheetRowIndex));
  const audit = buildCoverageAudit(rows);
  const lists = buildListCoverageAudits(rows);
  const missingRows = audit.rows.filter(
    (row) => row.status === "Missing exact problem",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Library"
        title="Coverage"
        description="Bundled Blind 75, Grind 75, NeetCode 150, and LeetCode 75 audit. Missing rows are suggestions only."
      />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Canonical" value={audit.total.toString()} />
        <Stat label="Covered" value={audit.covered.toString()} accent="text-accent" />
        <Stat label="Concept" value={audit.conceptCovered.toString()} accent="text-warn" />
        <Stat label="Missing" value={audit.missing.toString()} accent="text-danger" />
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {lists.map((list) => (
          <ListCard key={list.listKey} list={list} />
        ))}
      </section>

      <Panel className="overflow-hidden">
        <div className="border-b border-border px-4 py-3 sm:px-5">
          <h2 className="text-sm font-medium tracking-tight">
            Missing programs to add
          </h2>
          <p className="mt-1 text-xs text-muted">
            These are suggestions only. Add them to the Google Sheet manually if
            you want them in the main tracker.
          </p>
        </div>
        <div className="divide-y divide-border">
          {missingRows.map((row) => (
            <CoverageItem key={row.canonical.leetcodeId} row={row} />
          ))}
        </div>
      </Panel>
    </div>
  );
}

function ListCard({ list }: { list: ListCoverageSummary }) {
  return (
    <SpotlightCard className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            {list.listName}
          </h2>
          <a
            href={list.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-info hover:underline"
          >
            source · {list.version}
          </a>
        </div>
        <div className="text-right text-xs text-muted">
          <div className="font-semibold text-zinc-100">
            {list.covered}/{list.total}
          </div>
          <div>{list.missing} missing</div>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {list.topics.map((topic) => (
          <TopicRow
            key={`${list.listKey}-${topic.topic}`}
            topic={topic}
          />
        ))}
      </div>
    </SpotlightCard>
  );
}

function TopicRow({ topic }: { topic: TopicCoverageSummary }) {
  const pct = topic.total ? ((topic.covered + topic.conceptCovered) / topic.total) * 100 : 0;
  const missing = topic.rows.filter((row) => row.status === "Missing exact problem");

  return (
    <details className="rounded-xl border border-border bg-bg/60 px-3 py-2">
      <summary className="cursor-pointer list-none">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm text-zinc-100">{topic.topic}</div>
            <div className="text-[11px] text-muted">
              {topic.covered} exact · {topic.conceptCovered} concept ·{" "}
              {topic.missing} missing
            </div>
          </div>
          <div className="shrink-0 text-xs text-muted">
            {pct.toFixed(0)}%
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
          <div
            className="h-full bg-accent"
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      </summary>
      {missing.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {missing.map((row) => (
            <li key={row.canonical.leetcodeId} className="text-xs">
              <a
                href={`https://leetcode.com/problems/${row.canonical.slug}/`}
                target="_blank"
                rel="noreferrer"
                className="text-zinc-200 hover:text-info hover:underline"
              >
                LC {row.canonical.leetcodeId} · {row.canonical.title}
              </a>
              <span className="text-muted"> · {row.canonical.difficulty}</span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function CoverageItem({ row }: { row: CoverageRow }) {
  const url = `https://leetcode.com/problems/${row.canonical.slug}/`;
  const missing = row.status === "Missing exact problem";

  return (
    <article className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:px-5">
      <div className="min-w-0">
        <div
          className={`text-[11px] uppercase tracking-wider ${
            missing ? "text-danger" : "text-warn"
          }`}
        >
          {row.status}
        </div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-zinc-100 hover:text-info hover:underline"
        >
          LC {row.canonical.leetcodeId} · {row.canonical.title}
        </a>
        <p className="mt-0.5 text-xs text-muted">
          {row.canonical.topic} · {row.canonical.difficulty} · {row.reason}
        </p>
        {row.matchedProblem && (
          <p className="mt-1 text-xs text-muted">
            Alternate:{" "}
            <span className="text-zinc-300">{row.matchedProblem.question}</span>
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 sm:max-w-xs sm:justify-end">
        {row.sourceLists.map((source) => (
          <span
            key={source}
            className="rounded-full border border-border px-2 py-1 text-[11px] text-muted"
          >
            {source}
          </span>
        ))}
      </div>
    </article>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <SpotlightCard className="p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${accent ?? ""}`}>
        {value}
      </div>
    </SpotlightCard>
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
