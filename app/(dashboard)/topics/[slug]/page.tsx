import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { problems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { ProblemTable } from "@/components/problem-table";
import { slugifyTopic as slugify } from "@/lib/problems/roadmap";
import {
  matchesTrailTopic,
  trailTopicFromSlug,
} from "@/lib/problems/trail-topics";

export const dynamic = "force-dynamic";

export default async function TopicDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await auth();
  if (!session?.user) return null;
  const { slug } = await params;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <div className="text-sm text-muted">No active sheet.</div>;
  const all = await db
    .select()
    .from(problems)
    .where(eq(problems.sheetSourceId, active.id));
  const exactTopic = [...new Set(all.map((r) => r.topic).filter(Boolean))].find(
    (t) => slugify(t!) === slug,
  );
  const trailTopic = trailTopicFromSlug(slug);
  const topic = trailTopic ?? exactTopic;
  if (!topic) notFound();

  const rows = all
    .filter((r) =>
      trailTopic ? matchesTrailTopic(r.topic ?? "", trailTopic) : r.topic === exactTopic,
    )
    .sort((a, b) => (a.sheetRowIndex ?? 0) - (b.sheetRowIndex ?? 0));
  if (rows.length === 0) notFound();
  const sourceTopics = new Set(rows.map((row) => row.topic).filter(Boolean));

  return (
    <div className="max-w-7xl">
      <header className="mb-5">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
          {topic}
        </h1>
        <p className="text-sm text-muted mt-1">
          {rows.length} problems
          {sourceTopics.size > 1 ? ` across ${sourceTopics.size} topics` : ""}
        </p>
      </header>
      <ProblemTable rows={rows} indexMode={sourceTopics.size > 1 ? "global" : "topic"} />
    </div>
  );
}
