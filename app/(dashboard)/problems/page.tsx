import { auth } from "@/lib/auth";
import { db } from "@/db";
import { problems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { ProblemTable } from "@/components/problem-table";
import { PageHeader } from "@/components/ui/page-header";

export const dynamic = "force-dynamic";

export default async function ProblemsPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) {
    return (
      <div className="text-sm text-muted">No active sheet. Set one in Settings.</div>
    );
  }
  const rows = await db
    .select()
    .from(problems)
    .where(eq(problems.sheetSourceId, active.id))
    .orderBy(problems.sheetRowIndex);

  return (
    <div>
      <PageHeader
        eyebrow="Library"
        title="Problems"
        description={`${rows.length} synced from ${active.sheetTitle ?? "your sheet"}. Numbered globally (1–${rows.length}) in sheet order.`}
      />
      <ProblemTable rows={rows} indexMode="global" />
    </div>
  );
}
