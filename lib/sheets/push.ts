import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { problems, sheetSources } from "@/db/schema";
import { getSheetsClient } from "./client";

type Patch = {
  status?: string;
  tries?: number;
  notes?: string | null;
};

// Column letters per the tracker layout: #, Topic, Question, Why It Matters,
// Pattern, Diff, Link, Status, Tries, Notes  ->  A B C D E F G H I J
const COL = { status: "H", tries: "I", notes: "J" } as const;

export type PushResult =
  | { ok: true }
  | { ok: false; code: 409 | 404 | 500; error: string };

/**
 * Push patch to the active sheet, then update the local problem row.
 * If the active sheet has been swapped, refuse with 409.
 */
export async function pushProblemPatch(
  userId: string,
  problemId: number,
  patch: Patch,
): Promise<PushResult> {
  const [p] = await db
    .select()
    .from(problems)
    .where(eq(problems.id, problemId))
    .limit(1);
  if (!p) return { ok: false, code: 404, error: "problem not found" };

  const [src] = await db
    .select()
    .from(sheetSources)
    .where(
      and(eq(sheetSources.userId, userId), eq(sheetSources.isActive, true)),
    )
    .limit(1);
  if (!src) return { ok: false, code: 404, error: "no active sheet source" };
  if (src.id !== p.sheetSourceId)
    return {
      ok: false,
      code: 409,
      error: "active sheet changed since page load — refresh required",
    };

  const sheets = getSheetsClient();
  const data: { range: string; values: unknown[][] }[] = [];
  if (patch.status != null) {
    data.push({
      range: `'${src.trackerTabName}'!${COL.status}${p.sheetRowIndex}`,
      values: [[patch.status]],
    });
  }
  if (patch.tries != null) {
    data.push({
      range: `'${src.trackerTabName}'!${COL.tries}${p.sheetRowIndex}`,
      values: [[patch.tries]],
    });
  }
  if (patch.notes !== undefined) {
    data.push({
      range: `'${src.trackerTabName}'!${COL.notes}${p.sheetRowIndex}`,
      values: [[patch.notes ?? ""]],
    });
  }
  if (data.length === 0) return { ok: true };

  try {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: src.sheetId,
      requestBody: {
        valueInputOption: "USER_ENTERED",
        data,
      },
    });
  } catch (e) {
    return { ok: false, code: 500, error: (e as Error).message };
  }

  // Mirror locally only after the sheet write succeeded
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.status != null) update.status = patch.status;
  if (patch.tries != null) update.tries = patch.tries;
  if (patch.notes !== undefined) update.notes = patch.notes;
  await db.update(problems).set(update).where(eq(problems.id, problemId));

  return { ok: true };
}
