import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { sheetSources } from "@/db/schema";
import { extractSheetId } from "./client";
import { pullSheet } from "./pull";
import { validateSheet } from "./validate";

export type SwapResult =
  | {
      ok: true;
      sheetSourceId: number;
      sheetTitle: string;
      trackerTabName: string;
      rowCount: number;
    }
  | {
      ok: false;
      reason: string;
      message: string;
      headerDiff?: string[];
      allTabs?: string[];
    };

export async function swapToSheet(
  userId: string,
  input: string,
  preferredTab?: string,
  label?: string,
): Promise<SwapResult> {
  const sheetId = extractSheetId(input);
  if (!sheetId)
    return {
      ok: false,
      reason: "invalid_input",
      message: "Could not parse a sheet ID from the input.",
    };

  const validation = await validateSheet(sheetId, preferredTab);
  if (!validation.ok)
    return {
      ok: false,
      reason: validation.reason,
      message: validation.message,
      headerDiff: validation.headerDiff,
      allTabs: validation.allTabs,
    };

  // Insert new source as inactive; sync it; then flip activation.
  const [inserted] = await db
    .insert(sheetSources)
    .values({
      userId,
      sheetId,
      sheetTitle: validation.sheetTitle,
      trackerTabName: validation.trackerTabName,
      label: label ?? null,
      isActive: false,
      lastValidatedAt: new Date(),
    })
    .returning();

  const sync = await pullSheet(inserted.id);
  if (!sync.ok) {
    // Leave the row in place but inactive so the user can see what failed.
    return {
      ok: false,
      reason: "sync_failed",
      message: sync.error ?? "Initial sync failed.",
    };
  }

  // Flip activation atomically
  await db.transaction(async (tx) => {
    await tx
      .update(sheetSources)
      .set({ isActive: false })
      .where(
        and(eq(sheetSources.userId, userId), eq(sheetSources.isActive, true)),
      );
    await tx
      .update(sheetSources)
      .set({ isActive: true })
      .where(eq(sheetSources.id, inserted.id));
  });

  return {
    ok: true,
    sheetSourceId: inserted.id,
    sheetTitle: validation.sheetTitle,
    trackerTabName: validation.trackerTabName,
    rowCount: sync.rowCount ?? 0,
  };
}

export async function ensureInitialSheet(userId: string) {
  const initial = process.env.GOOGLE_INITIAL_SHEET_ID;
  if (!initial) return null;
  const [existing] = await db
    .select()
    .from(sheetSources)
    .where(
      and(eq(sheetSources.userId, userId), eq(sheetSources.sheetId, initial)),
    )
    .limit(1);
  if (existing) return existing;
  const result = await swapToSheet(userId, initial, undefined, "Initial");
  if (!result.ok) return null;
  const [row] = await db
    .select()
    .from(sheetSources)
    .where(eq(sheetSources.id, result.sheetSourceId))
    .limit(1);
  return row ?? null;
}
