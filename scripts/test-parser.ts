/**
 * Local smoke test: reads the bundled DSA_Tracker_Final*.xlsx, mimics what the
 * Sheets API would return, and runs the same parser. Verifies row count and a
 * few known rows so we can develop without external Google access.
 */
import * as XLSX from "xlsx";
import { parseProblems, validateHeader } from "../lib/sheets/parse";

const wb = XLSX.readFile("DSA_Tracker_Final (1).xlsx");
const ws = wb.Sheets["📋 Tracker"];
if (!ws) throw new Error("missing 📋 Tracker tab");
const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: null });
// Match the live sheet behavior: server reads A3:J onwards, so the first row in
// that range is the header.
const headerRow = rows[2];
const body = rows.slice(3);
const headerValidation = validateHeader(headerRow);
console.log("header ok?", headerValidation.ok);
if (!headerValidation.ok) console.log(headerValidation);

const parsed = parseProblems(body, /* sheetRowOffset = */ 4);
console.log("parsed problems:", parsed.length);
const counts = parsed.reduce(
  (acc, p) => {
    acc[p.status] = (acc[p.status] ?? 0) + 1;
    return acc;
  },
  {} as Record<string, number>,
);
console.log("by status:", counts);
console.log("first 3:", parsed.slice(0, 3).map((p) => ({
  n: p.problemNumber,
  q: p.question.slice(0, 40),
  topic: p.topic,
  lc: p.leetcodeId,
})));
