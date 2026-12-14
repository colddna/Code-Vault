"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { useSearch } from "@/lib/vault";
import styles from "./KnowledgePanel.module.css";

/**
 * Search results, in place of the topic list while there's search text.
 * Waits until typing pauses (300 ms) before asking, and a search that's out of date is cancelled.
 * The last results stay showing until the new ones arrive.
 */
export function SearchResults({ query }: { query: string }) {
  const settled = useDebouncedValue(query, 300, "");
  const search = useSearch(settled);
  const pathname = usePathname();
  const data = search.data;

  if (search.isError) {
    return (
      <div className={styles.note} role="alert">
        <p>{search.error.message}</p>
        <button className="btn btn-small" onClick={() => search.refetch()}>
          Retry
        </button>
      </div>
    );
  }
  if (!data) return <p className={styles.note}>Searching…</p>;

  // Still typing, or the newest search hasn't answered yet.
  const catchingUp = settled !== query || search.isPlaceholderData || search.isFetching;
  const hits = data.results;
  if (hits.length === 0) {
    return (
      <p className={styles.note} role="status">
        No results for &ldquo;{data.query}&rdquo;.{catchingUp && " Searching…"}
      </p>
    );
  }

  return (
    <div>
      <p className={styles.resultsHeading} role="status">
        {hits.length} {hits.length === 1 ? "result" : "results"}
        {data.mode === "ranked" ? ", best match first" : " (partial matches)"}
        {catchingUp && " · searching…"}
      </p>
      <ul className={styles.results}>
        {hits.map((hit) => (
          <li key={hit._id}>
            <Link href={`/entries/${hit._id}`} className={styles.result} data-active={pathname === `/entries/${hit._id}`}>
              <span className={styles.resultTitle}>{hit.title}</span>
              <span className={styles.resultMeta}>
                {hit.topicId?.name ?? "No topic"} · {hit.language}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
