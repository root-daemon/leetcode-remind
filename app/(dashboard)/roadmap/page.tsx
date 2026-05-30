import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRoadmap, slugifyTopic } from "@/lib/problems/roadmap";
import { leetcodeUrl } from "@/lib/leetcode/url";
import { DifficultyChip } from "@/components/chips";
import { StatusDropdown, type Status } from "@/components/status-dropdown";
import { PageHeadings } from "@/components/page-headings";

export const dynamic = "force-dynamic";

export default async function RoadmapPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) {
    return (
      <div className="text-sm text-muted">
        No active sheet. Set one in{" "}
        <Link href="/settings" className="text-info hover:underline">
          Settings
        </Link>
        .
      </div>
    );
  }

  const sections = await getRoadmap(active.id);
  const totals = sections.reduce(
    (acc, s) => {
      acc.total += s.total;
      acc.done += s.done;
      return acc;
    },
    { total: 0, done: 0 },
  );
  const overall = totals.total ? (totals.done / totals.total) * 100 : 0;

  const headings = sections.map((s) => ({
    id: `topic-${slugifyTopic(s.topic)}`,
    label: s.topic,
  }));

  return (
    <div className="max-w-7xl lg:grid lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-8">
      <div className="space-y-6 min-w-0">
        <header className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
              Roadmap
            </h1>
            <div className="text-sm text-muted">
              {totals.done}/{totals.total} ·{" "}
              <span className="text-zinc-200">{overall.toFixed(1)}%</span>
            </div>
          </div>
          <p className="text-sm text-muted">
            Topic-by-topic plan mirroring{" "}
            <span className="text-zinc-300">{active.sheetTitle}</span>. Jump to
            a section, work top-down.
          </p>
          <div className="h-1.5 bg-border rounded-full overflow-hidden">
            <div
              className="h-full bg-accent transition-[width] duration-500"
              style={{ width: `${overall}%` }}
            />
          </div>
        </header>

        <nav className="lg:hidden flex flex-wrap gap-1.5 rounded-xl border border-border bg-panel p-3">
          {sections.map((s) => (
            <a
              key={s.topic}
              href={`#topic-${slugifyTopic(s.topic)}`}
              className="text-xs px-2 py-1 rounded-md text-muted hover:text-zinc-100 hover:bg-white/[0.04] transition flex items-center gap-1.5"
            >
              <span>{s.topic}</span>
              <span className="text-[10px] text-muted/70">
                {s.done}/{s.total}
              </span>
            </a>
          ))}
        </nav>

        <div className="space-y-4">
          {sections.map((s, idx) => (
            <Section key={s.topic} section={s} index={idx + 1} />
          ))}
        </div>
      </div>

      <PageHeadings items={headings} />
    </div>
  );
}

function Section({
  section,
  index,
}: {
  section: Awaited<ReturnType<typeof getRoadmap>>[number];
  index: number;
}) {
  const id = `topic-${slugifyTopic(section.topic)}`;
  return (
    <section
      id={id}
      className="rounded-xl border border-border bg-panel overflow-hidden scroll-mt-20"
    >
      <header className="p-4 sm:p-5 border-b border-border bg-white/[0.015]">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="text-xs font-mono text-muted">
              {String(index).padStart(2, "0")}
            </span>
            <h2 className="text-base sm:text-lg font-semibold tracking-tight truncate">
              {section.topic}
            </h2>
            <Link
              href={`/topics/${slugifyTopic(section.topic)}`}
              className="text-xs text-info hover:underline shrink-0"
            >
              detail →
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 text-xs flex-wrap">
            <span className="text-muted">
              {section.done}/{section.total} ·{" "}
              <span className="text-zinc-200">
                {section.percentDone.toFixed(0)}%
              </span>
            </span>
            <span className="text-muted hidden sm:inline">·</span>
            <span className="text-sky-300/80">{section.inProgress} doing</span>
            <span className="text-amber-300/80">{section.revisit} revisit</span>
            <span className="text-muted">{section.notStarted} todo</span>
          </div>
        </div>
        <div className="h-1 mt-3 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-accent transition-[width] duration-500"
            style={{ width: `${section.percentDone}%` }}
          />
        </div>
      </header>

      <ul className="divide-y divide-border">
        {section.problems.map((p) => {
          const url = leetcodeUrl(p.leetcodeSlug);
          return (
            <li
              key={p.id}
              className="px-3 sm:px-5 py-2.5 hover:bg-white/[0.015] flex items-center gap-2 sm:gap-4"
            >
              <span className="text-xs font-mono text-muted w-6 shrink-0 text-right hidden sm:inline">
                {p.problemNumber ?? "·"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-zinc-100 hover:text-info hover:underline truncate"
                    >
                      {p.question}
                    </a>
                  ) : (
                    <span className="text-sm text-zinc-100 truncate">
                      {p.question}
                    </span>
                  )}
                  {p.leetcodeId != null && (
                    <span className="text-[10px] font-mono text-muted shrink-0 hidden sm:inline">
                      LC #{p.leetcodeId}
                    </span>
                  )}
                </div>
                {p.pattern && (
                  <p className="text-xs text-muted mt-0.5 truncate">
                    {p.pattern}
                  </p>
                )}
              </div>
              <div className="hidden sm:block">
                <DifficultyChip value={p.difficulty} />
              </div>
              <StatusDropdown id={p.id} value={p.status as Status} />
              {p.tries > 0 && (
                <span className="text-[10px] font-mono text-muted w-8 text-right shrink-0 hidden sm:inline">
                  ×{p.tries}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
