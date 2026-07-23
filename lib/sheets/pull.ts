import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLog,
  problems,
  sheetSources,
  syncState,
  topics,
} from "@/db/schema";
import { resolveSlugsForProblems } from "@/lib/leetcode/resolve";
import { reconcileCompanionProgress } from "@/lib/study/reconcile";
import { getSheetsClient } from "./client";
import { hashRows, parseProblems, validateHeader } from "./parse";

export type PullResult = {
  ok: boolean;
  rowCount?: number;
  changed?: boolean;
  error?: string;
};

const DATA_START_ROW = 3; // 1-based; row 3 is the header — body starts at row 4

export async function pullSheet(sheetSourceId: number): Promise<PullResult> {
  const [source] = await db
    .select()
    .from(sheetSources)
    .where(eq(sheetSources.id, sheetSourceId))
    .limit(1);
  if (!source) return { ok: false, error: "sheet_source not found" };

  const sheets = getSheetsClient();
  let values: unknown[][] = [];
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: source.sheetId,
      range: `'${source.trackerTabName}'!A3:J`,
    });
    values = (res.data.values ?? []) as unknown[][];
  } catch (e) {
    const msg = (e as Error).message;
    await recordSyncError(sheetSourceId, msg);
    return { ok: false, error: msg };
  }

  const headerRow = values[0] ?? [];
  const headerValidation = validateHeader(headerRow);
  if (!headerValidation.ok) {
    const msg = `Header mismatch: ${headerValidation.diff.join("; ")}`;
    await recordSyncError(sheetSourceId, msg);
    return { ok: false, error: msg };
  }

  const body = values.slice(1);
  const parsed = parseProblems(body, DATA_START_ROW + 1);
  const hash = hashRows(parsed);

  // Skip work if nothing changed AND the problems table is actually consistent
  // with the cached hash. If the problems rows were lost (e.g. truncated
  // out-of-band), the hash alone would otherwise leave the table permanently
  // empty since the body of the sync is skipped.
  const [state] = await db
    .select()
    .from(syncState)
    .where(eq(syncState.sheetSourceId, sheetSourceId))
    .limit(1);
  const [{ count: existingCount } = { count: 0 }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId));
  if (
    state?.lastSheetPullHash === hash &&
    Number(existingCount) === parsed.length
  ) {
    await db
      .insert(syncState)
      .values({
        sheetSourceId,
        lastSheetPullAt: new Date(),
        lastSheetPullHash: hash,
        rowCount: parsed.length,
        lastError: null,
      })
      .onConflictDoUpdate({
        target: syncState.sheetSourceId,
        set: { lastSheetPullAt: new Date(), lastError: null },
      });
    return { ok: true, rowCount: parsed.length, changed: false };
  }

  // Resolve LC slugs for parsed rows
  const slugMap = await resolveSlugsForProblems(parsed.map((p) => p.leetcodeId));

  // Snapshot current rows so we can detect status transitions and log activity
  const existingRows = await db
    .select({
      id: problems.id,
      rowIndex: problems.sheetRowIndex,
      status: problems.status,
    })
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId));
  const existingByRow = new Map(
    existingRows.map((r) => [r.rowIndex, r] as const),
  );
  const activityRows: {
    userId: string;
    problemId: number | null;
    fromStatus: string | null;
    toStatus: string | null;
  }[] = [];

  // Upsert problems by (sheet_source_id, sheet_row_index)
  const seenRowIndexes = new Set<number>();
  for (const p of parsed) {
    seenRowIndexes.add(p.sheetRowIndex);
    const before = existingByRow.get(p.sheetRowIndex);
    if (before && before.status !== p.status) {
      activityRows.push({
        userId: source.userId,
        problemId: before.id,
        fromStatus: before.status,
        toStatus: p.status,
      });
    }
    await db
      .insert(problems)
      .values({
        sheetSourceId,
        sheetRowIndex: p.sheetRowIndex,
        problemNumber: p.problemNumber,
        topic: p.topic,
        question: p.question,
        whyItMatters: p.whyItMatters,
        pattern: p.pattern,
        difficulty: p.difficulty,
        rawLink: p.rawLink,
        leetcodeId: p.leetcodeId,
        leetcodeSlug: p.leetcodeId ? slugMap.get(p.leetcodeId) ?? null : null,
        status: p.status,
        tries: p.tries,
        notes: p.notes,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [problems.sheetSourceId, problems.sheetRowIndex],
        set: {
          problemNumber: p.problemNumber,
          topic: p.topic,
          question: p.question,
          whyItMatters: p.whyItMatters,
          pattern: p.pattern,
          difficulty: p.difficulty,
          rawLink: p.rawLink,
          leetcodeId: p.leetcodeId,
          leetcodeSlug: p.leetcodeId ? slugMap.get(p.leetcodeId) ?? null : null,
          status: p.status,
          tries: p.tries,
          notes: p.notes,
          updatedAt: new Date(),
        },
      });
  }

  // Delete rows that no longer exist in the sheet
  const stale = existingRows
    .filter((r) => !seenRowIndexes.has(r.rowIndex))
    .map((r) => r.id);
  if (stale.length) {
    await db.delete(problems).where(inArray(problems.id, stale));
  }

  if (activityRows.length) {
    await db.insert(activityLog).values(activityRows);
  }

  // Recompute topics
  await rebuildTopics(sheetSourceId);

  await db
    .insert(syncState)
    .values({
      sheetSourceId,
      lastSheetPullAt: new Date(),
      lastSheetPullHash: hash,
      rowCount: parsed.length,
      lastError: null,
    })
    .onConflictDoUpdate({
      target: syncState.sheetSourceId,
      set: {
        lastSheetPullAt: new Date(),
        lastSheetPullHash: hash,
        rowCount: parsed.length,
        lastError: null,
      },
    });

  await db
    .update(sheetSources)
    .set({ lastValidatedAt: new Date() })
    .where(eq(sheetSources.id, sheetSourceId));

  // Sheet edits outside the app still count toward companion progress.
  await reconcileCompanionProgress(source.userId);

  return { ok: true, rowCount: parsed.length, changed: true };
}

async function rebuildTopics(sheetSourceId: number) {
  const rows = await db
    .select({ topic: problems.topic, number: problems.problemNumber })
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId));
  const order = new Map<string, number>();
  for (const r of rows) {
    if (!r.topic) continue;
    const cur = order.get(r.topic);
    if (cur == null || (r.number != null && r.number < cur)) {
      order.set(r.topic, r.number ?? 9999);
    }
  }
  await db.delete(topics).where(eq(topics.sheetSourceId, sheetSourceId));
  if (order.size === 0) return;
  await db.insert(topics).values(
    [...order.entries()].map(([name, ordering]) => ({
      sheetSourceId,
      name,
      ordering,
    })),
  );
}

async function recordSyncError(sheetSourceId: number, message: string) {
  await db
    .insert(syncState)
    .values({
      sheetSourceId,
      lastSheetPullAt: new Date(),
      lastError: message,
      rowCount: 0,
    })
    .onConflictDoUpdate({
      target: syncState.sheetSourceId,
      set: { lastSheetPullAt: new Date(), lastError: message },
    });
}

export async function getActiveSheetSource(userId: string) {
  const [src] = await db
    .select()
    .from(sheetSources)
    .where(
      and(eq(sheetSources.userId, userId), eq(sheetSources.isActive, true)),
    )
    .limit(1);
  return src ?? null;
}
