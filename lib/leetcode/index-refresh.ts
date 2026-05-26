import { LeetCodeAdvanced } from "@leetnotion/leetcode-api";
import { db } from "@/db";
import { leetcodeIndex, problems } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

/**
 * Fetch the slug<->number map from leetcode.com (no auth needed for public mapping),
 * bulk-upsert into leetcode_index, then back-fill leetcode_slug on problems that
 * had a leetcode_id but no slug yet.
 */
export async function refreshLeetcodeIndex(): Promise<{
  inserted: number;
  total: number;
}> {
  const lc = new LeetCodeAdvanced();
  const slugToNumber = await lc.getTitleSlugQuestionNumberMapping();

  type Row = { number: number; title: string; slug: string };
  const rows: Row[] = [];
  for (const [slug, idStr] of Object.entries(slugToNumber)) {
    const number = Number(idStr);
    if (!Number.isFinite(number) || number <= 0) continue;
    const title = slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    rows.push({ number, slug, title });
  }

  // Chunked upsert to avoid hitting parameter limits
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK);
    await db
      .insert(leetcodeIndex)
      .values(
        slice.map((r) => ({
          number: r.number,
          slug: r.slug,
          title: r.title,
          refreshedAt: new Date(),
        })),
      )
      .onConflictDoUpdate({
        target: leetcodeIndex.number,
        set: {
          slug: sql`excluded.slug`,
          title: sql`excluded.title`,
          refreshedAt: new Date(),
        },
      });
  }

  // Back-fill any problems that have leetcode_id but no slug yet
  await db.execute(sql`
    UPDATE problems p
    SET leetcode_slug = li.slug
    FROM leetcode_index li
    WHERE p.leetcode_id IS NOT NULL
      AND p.leetcode_slug IS NULL
      AND p.leetcode_id = li.number
  `);

  return { inserted: rows.length, total: rows.length };
}
