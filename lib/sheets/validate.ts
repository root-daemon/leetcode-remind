import type { sheets_v4 } from "googleapis";
import { getSheetsClient } from "./client";
import { EXPECTED_HEADERS, validateHeader } from "./parse";

const PREFERRED_TAB_NAMES = ["📋 Tracker", "Tracker", "tracker"];

export type SheetValidation =
  | {
      ok: true;
      sheetTitle: string;
      trackerTabName: string;
      allTabs: string[];
    }
  | {
      ok: false;
      reason:
        | "not_found"
        | "no_access"
        | "no_tracker_tab"
        | "header_mismatch"
        | "unknown";
      message: string;
      sheetTitle?: string;
      allTabs?: string[];
      headerDiff?: string[];
    };

export async function validateSheet(
  sheetId: string,
  preferredTab?: string,
): Promise<SheetValidation> {
  const sheets = getSheetsClient();
  let meta: sheets_v4.Schema$Spreadsheet;
  try {
    const res = await sheets.spreadsheets.get({ spreadsheetId: sheetId });
    meta = res.data;
  } catch (e) {
    const err = e as { code?: number; message?: string };
    if (err.code === 403)
      return {
        ok: false,
        reason: "no_access",
        message:
          "Service account does not have access to this sheet. Share it as Editor with " +
          (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "the service account"),
      };
    if (err.code === 404)
      return {
        ok: false,
        reason: "not_found",
        message: "Sheet not found. Check the URL/ID.",
      };
    return {
      ok: false,
      reason: "unknown",
      message: err.message ?? "Unknown error",
    };
  }

  const sheetTitle = meta.properties?.title ?? "Untitled";
  const tabs = (meta.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => !!t);

  const tab =
    (preferredTab && tabs.includes(preferredTab) ? preferredTab : undefined) ??
    PREFERRED_TAB_NAMES.find((p) => tabs.includes(p)) ??
    tabs[0];

  if (!tab) {
    return {
      ok: false,
      reason: "no_tracker_tab",
      message: "Sheet has no readable tabs.",
      sheetTitle,
      allTabs: tabs,
    };
  }

  // Read just the header row (row 3) to validate
  const range = `'${tab}'!A3:J3`;
  const valRes = await sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range,
  });
  const headerRow = valRes.data.values?.[0] ?? [];
  const validation = validateHeader(headerRow);
  if (!validation.ok) {
    return {
      ok: false,
      reason: "header_mismatch",
      message: `Header row in tab "${tab}" doesn't match the expected tracker schema.`,
      sheetTitle,
      allTabs: tabs,
      headerDiff: validation.diff,
    };
  }

  return { ok: true, sheetTitle, trackerTabName: tab, allTabs: tabs };
}

export { EXPECTED_HEADERS };
