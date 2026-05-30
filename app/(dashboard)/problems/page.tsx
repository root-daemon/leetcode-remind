import { auth } from "@/lib/auth";
import { db } from "@/db";
import { problems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { ProblemTable } from "@/components/problem-table";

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
    <div className="max-w-7xl">
      <header className="mb-5">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
          Problems
        </h1>
        <p className="text-sm text-muted mt-1">
          {rows.length} synced from{" "}
          <span className="text-zinc-300">{active.sheetTitle}</span>. Numbered
          globally (1–{rows.length}) in sheet order.
        </p>
      </header>
      <ProblemTable rows={rows} indexMode="global" />
    </div>
  );
}
