import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { activityLog, problems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { pushProblemPatch } from "@/lib/sheets/push";
import { syncAssignmentsForSolvedProblem } from "@/lib/study/reconcile";

const patchSchema = z.object({
  status: z
    .enum(["Done", "In Progress", "Revisit", "Not Started"])
    .optional(),
  tries: z.number().int().min(0).max(999).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Read current row to log status transitions
  const [before] = await db
    .select()
    .from(problems)
    .where(eq(problems.id, id))
    .limit(1);
  if (!before)
    return NextResponse.json({ error: "not_found" }, { status: 404 });

  const result = await pushProblemPatch(session.user.id, id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.code });
  }

  if (parsed.data.status && parsed.data.status !== before.status) {
    await db.insert(activityLog).values({
      userId: session.user.id,
      problemId: id,
      fromStatus: before.status,
      toStatus: parsed.data.status,
    });
  }

  const [after] = await db
    .select()
    .from(problems)
    .where(eq(problems.id, id))
    .limit(1);

  let companion = { credited: false, syncedItems: 0 };
  if (
    after &&
    parsed.data.status &&
    ["done", "revisit"].includes(parsed.data.status.toLowerCase())
  ) {
    companion = await syncAssignmentsForSolvedProblem(session.user.id, id, {
      source: "problems_api",
    });
  }

  return NextResponse.json({ ok: true, problem: after, companion });
}
