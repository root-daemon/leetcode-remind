import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRevisionQueue } from "@/lib/revision/queue";
import { ReviewCards } from "@/components/revision-client";
import { DifficultyChip } from "@/components/chips";
import { leetcodeUrl } from "@/lib/leetcode/url";

export const dynamic = "force-dynamic";

export default async function RevisionPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const queue = await getRevisionQueue(session.user.id, active.id);

  return (
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Revision
          </h1>
          <div className="text-sm text-muted">
            {queue.reviews.length}/3 reviews · {queue.newProblems.length}/5 new
          </div>
        </div>
        <p className="text-sm text-muted">
          Daily mix: spaced repetition first, then new problems to protect the
          deadline pace.
        </p>
      </header>

      <ReviewCards initialItems={queue.reviews} />

      <section className="rounded-xl border border-border bg-panel p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h2 className="text-sm font-medium tracking-tight">New today</h2>
          <span className="text-xs text-muted">5 picked</span>
        </div>
        <ul className="divide-y divide-border">
          {queue.newProblems.map(({ problem, reason }) => {
            const url = leetcodeUrl(problem.leetcodeSlug);
            return (
              <li key={problem.id} className="py-3 flex items-center gap-3">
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
                  <p className="text-xs text-muted mt-0.5">
                    {problem.topic ?? "Uncategorized"} · picked for {reason}
                  </p>
                </div>
                <DifficultyChip value={problem.difficulty} />
              </li>
            );
          })}
        </ul>
      </section>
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
