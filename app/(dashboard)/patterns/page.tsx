import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { problems } from "@/db/schema";
import { PatternLibrary } from "@/components/pattern-library";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { buildPatternLibrary } from "@/lib/problems/pattern-library";

export const dynamic = "force-dynamic";

export default async function PatternsPage() {
  const session = await auth();
  if (!session?.user) return null;

  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <NoSheet />;

  const rows = await db
    .select()
    .from(problems)
    .where(eq(problems.sheetSourceId, active.id))
    .orderBy(asc(problems.sheetRowIndex));
  const data = buildPatternLibrary(rows);

  if (data.total === 0) return <NoCoveredProblems />;
  return <PatternLibrary data={data} />;
}

function NoSheet() {
  return (
    <div className="max-w-xl">
      <PageHeader
        eyebrow="Solved-problem atlas"
        title="Pattern Library"
        description="Link your tracker sheet to build a revision library from the problems you have covered."
      />
      <Panel className="p-5">
        <p className="text-sm text-muted">No active tracker sheet is connected.</p>
        <Link href="/settings" className="mt-3 inline-block text-sm text-info hover:underline">
          Open Settings →
        </Link>
      </Panel>
    </div>
  );
}

function NoCoveredProblems() {
  return (
    <div className="max-w-xl">
      <PageHeader
        eyebrow="Solved-problem atlas"
        title="Pattern Library"
        description="This page grows automatically as you complete problems."
      />
      <Panel className="p-5">
        <h2 className="text-sm font-medium text-zinc-100">No covered problems yet</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Mark a problem as Done or Revisit, then it will appear here with its pattern cheat sheet and tracker notes.
        </p>
        <Link href="/problems" className="mt-3 inline-block text-sm text-info hover:underline">
          Browse Problems →
        </Link>
      </Panel>
    </div>
  );
}
