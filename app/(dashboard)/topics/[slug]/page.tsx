import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { problems } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { ProblemTable } from "@/components/problem-table";

export const dynamic = "force-dynamic";

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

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
  const topic = [...new Set(all.map((r) => r.topic).filter(Boolean))].find(
    (t) => slugify(t!) === slug,
  );
  if (!topic) notFound();
  const rows = all
    .filter((r) => r.topic === topic)
    .sort((a, b) => (a.problemNumber ?? 0) - (b.problemNumber ?? 0));

  return (
    <div className="max-w-7xl">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{topic}</h1>
        <p className="text-sm text-muted mt-1">{rows.length} problems</p>
      </header>
      <ProblemTable rows={rows} />
    </div>
  );
}
