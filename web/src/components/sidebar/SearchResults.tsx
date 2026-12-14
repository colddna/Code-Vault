"use client";

/**
 * Ranked search results, in place of the topic list while there's search text.
 * Coming: useDebouncedValue(query, 300 ms) → useSearch(q) → GET /entries/search?q=
 */
export function SearchResults({ query }: { query: string }) {
  return (
    <div className="shell">
      <strong>SearchResults</strong> <code>components/sidebar/SearchResults.tsx</code>
      <p>Results for &quot;{query}&quot; will show here.</p>
    </div>
  );
}
