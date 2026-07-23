import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRevisionQueue } from "@/lib/revision/queue";
import { ReviewCards } from "@/components/revision-client";
import { DifficultyChip } from "@/components/chips";
import { leetcodeUrl } from "@/lib/leetcode/url";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";

export const dynamic = "force-dynamic";

export default async function RevisionPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const queue = await getRevisionQueue(session.user.id, active.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Spaced repetition"
        title="Revision"
        description="Daily mix: spaced repetition first, then new problems to protect the deadline pace."
        actions={
          <div className="rounded-xl border border-border bg-panel px-3 py-2 text-sm text-muted">
            {queue.reviews.length}/3 reviews · {queue.newProblems.length}/5 new
          </div>
        }
      />

      <ReviewCards initialItems={queue.reviews} />

      <Panel className="p-4 sm:p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium tracking-tight">New today</h2>
          <span className="text-xs text-muted">5 picked</span>
        </div>
        <ul className="divide-y divide-border">
          {queue.newProblems.map(({ problem, reason }) => {
            const url = leetcodeUrl(problem.leetcodeSlug);
            return (
              <li key={problem.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-zinc-100 hover:text-info hover:underline"
                    >
                      {problem.question}
                    </a>
                  ) : (
                    <span className="text-sm text-zinc-100">
                      {problem.question}
                    </span>
                  )}
                  <p className="mt-0.5 text-xs text-muted">
                    {problem.topic ?? "Uncategorized"} · picked for {reason}
                  </p>
                </div>
                <DifficultyChip value={problem.difficulty} />
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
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
