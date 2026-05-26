import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { leetcodeIndex } from "@/db/schema";

/**
 * Look up slugs for an array of LeetCode question numbers using the cached index.
 * Returns a map of number → slug for those numbers present in the cache.
 */
export async function resolveSlugsForProblems(
  numbers: (number | null)[],
): Promise<Map<number, string>> {
  const unique = [...new Set(numbers.filter((n): n is number => n != null))];
  if (unique.length === 0) return new Map();
  const rows = await db
    .select({ number: leetcodeIndex.number, slug: leetcodeIndex.slug })
    .from(leetcodeIndex)
    .where(inArray(leetcodeIndex.number, unique));
  return new Map(rows.map((r) => [r.number, r.slug]));
}

export { leetcodeUrl } from "./url";
