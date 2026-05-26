export function leetcodeUrl(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return `https://leetcode.com/problems/${slug}/`;
}
