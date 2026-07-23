import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRevisionMap, type RevisionTopic } from "@/lib/revision/queue";

export const dynamic = "force-dynamic";

export default async function RevisionMapPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const { topics, coverage } = await getRevisionMap(session.user.id, active.id);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs font-medium uppercase tracking-[0.18em] text-accent">Progress</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Revision Map</h1>
        <p className="mt-1.5 text-sm text-muted">
          Topic health, due reviews, concept cards, and canonical-list gaps.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Canonical covered" value={`${coverage.covered}/${coverage.total}`} />
        <Stat label="Concept-covered" value={coverage.conceptCovered.toString()} />
        <Stat label="Missing exact" value={coverage.missing.toString()} />
        <Stat label="Topics" value={topics.length.toString()} />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {topics.map((topic) => (
          <TopicCard key={topic.topic} topic={topic} />
        ))}
      </section>
    </div>
  );
}

function TopicCard({ topic }: { topic: RevisionTopic }) {
  const tone =
    topic.health === "healthy"
      ? "text-accent"
      : topic.health === "review"
        ? "text-warn"
        : "text-danger";

  return (
    <article className="rounded-2xl border border-border bg-panel p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className={`text-[11px] uppercase tracking-wider ${tone}`}>
            {topic.health}
          </div>
          <h2 className="text-base font-semibold tracking-tight truncate">
            {topic.topic}
          </h2>
        </div>
        <div className="text-xs text-muted shrink-0">
          {topic.done}/{topic.total} done
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <Mini label="Due" value={topic.dueReviews.toString()} />
        <Mini label="Overdue" value={topic.overdueReviews.toString()} />
        <Mini label="Missing" value={topic.canonicalMissing.toString()} />
        <Mini label="Unfinished" value={topic.unfinished.toString()} />
      </div>
      <div className="mt-3">
        <div className="text-xs text-muted mb-2">Concept cards</div>
        {topic.concepts.length === 0 ? (
          <p className="text-xs text-muted">No concept card yet.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {topic.concepts.map((concept) => (
              <span
                key={concept.id}
                className="rounded-full border border-border px-2 py-1 text-xs text-zinc-200"
              >
                {concept.title}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-panel p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="font-semibold text-zinc-100">{value}</div>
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
