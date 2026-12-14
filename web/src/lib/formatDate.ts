/**
 * "Dec 13, 2026" from an entry's date ("2026-12-13", or the same at UTC midnight).
 * Read as a calendar date, so no time zone can move it to the day before.
 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
