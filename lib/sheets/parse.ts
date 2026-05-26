export const EXPECTED_HEADERS = [
  "#",
  "Topic",
  "Question",
  "Why It Matters",
  "Pattern",
  // accept both "Diff" and "Difficulty"
  "Diff",
  "Link",
  "Status",
  "Tries",
  "Notes",
] as const;

const HEADER_ALIASES: Record<string, string> = {
  Difficulty: "Diff",
};

export type ParsedProblem = {
  sheetRowIndex: number; // 1-based sheet row
  problemNumber: number;
  topic: string;
  question: string;
  whyItMatters: string | null;
  pattern: string | null;
  difficulty: string | null;
  rawLink: string | null;
  leetcodeId: number | null;
  status: string;
  tries: number;
  notes: string | null;
};

export type HeaderValidation =
  | { ok: true }
  | { ok: false; got: string[]; expected: string[]; diff: string[] };

export function normalizeHeader(h: string): string {
  return HEADER_ALIASES[h.trim()] ?? h.trim();
}

export function validateHeader(row: unknown[]): HeaderValidation {
  const got = row.map((c) => normalizeHeader(String(c ?? "")));
  const expected = [...EXPECTED_HEADERS];
  const diff: string[] = [];
  for (let i = 0; i < expected.length; i++) {
    if (got[i] !== expected[i]) {
      diff.push(`col ${i + 1}: expected "${expected[i]}", got "${got[i] ?? ""}"`);
    }
  }
  return diff.length === 0
    ? { ok: true }
    : { ok: false, got, expected, diff };
}

export function parseLeetcodeId(link: unknown): number | null {
  if (!link) return null;
  const m = String(link).match(/LC\s*#?\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

/**
 * Parse the body of the tracker sheet starting from sheetRowOffset (1-based row
 * number of the first row in `rows`). Skips rows whose col A is non-numeric
 * (section headers).
 */
export function parseProblems(
  rows: unknown[][],
  sheetRowOffset: number,
): ParsedProblem[] {
  const out: ParsedProblem[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const numCell = row[0];
    const num = typeof numCell === "number" ? numCell : Number(numCell);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) continue;

    const question = String(row[2] ?? "").trim();
    if (!question) continue;

    const triesRaw = row[8];
    const triesN = Number(triesRaw);

    const rawLink = row[6] != null ? String(row[6]).trim() : null;
    out.push({
      sheetRowIndex: sheetRowOffset + i,
      problemNumber: num,
      topic: String(row[1] ?? "").trim(),
      question,
      whyItMatters: row[3] != null ? String(row[3]).trim() || null : null,
      pattern: row[4] != null ? String(row[4]).trim() || null : null,
      difficulty: row[5] != null ? String(row[5]).trim() || null : null,
      rawLink,
      leetcodeId: parseLeetcodeId(rawLink),
      status: String(row[7] ?? "Not Started").trim() || "Not Started",
      tries: Number.isFinite(triesN) ? Math.max(0, Math.trunc(triesN)) : 0,
      notes: row[9] != null ? String(row[9]).trim() || null : null,
    });
  }
  return out;
}

export function hashRows(rows: ParsedProblem[]): string {
  // Cheap stable hash for change detection
  const s = rows
    .map(
      (r) =>
        `${r.sheetRowIndex}|${r.status}|${r.tries}|${r.notes ?? ""}|${
          r.question
        }`,
    )
    .join("\n");
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h.toString(36);
}
