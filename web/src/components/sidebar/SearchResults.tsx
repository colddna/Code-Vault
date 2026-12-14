"use client";

import Link from "next/link";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { useSearch } from "@/lib/vault";

/**
 * Search results, in place of the topic list while there's search text.
 * Waits until typing pauses (300 ms) before asking, and a search that's out of date is cancelled.
 */
export function SearchResults({ query }: { query: string }) {
  const settled = useDebouncedValue(query, 300, "");
  const search = useSearch(settled);
  // Still typing, or the newest search hasn't answered yet (older results stay showing).
  const catchingUp = settled !== query || search.isPlaceholderData || search.isFetching;
  const data = search.data;
  const count = data?.results.length ?? 0;

  return (
    <section aria-label="Search results">
      <p role="status">
        {search.isPending
          ? "Searching…"
          : data
            ? `${count === 0 ? "No" : count} ${count === 1 ? "match" : "matches"} for "${data.query}"${catchingUp ? " · searching…" : ""}`
            : ""}
      </p>
      {search.isError && (
        <p role="alert">
          {search.error.message}{" "}
          <button type="button" onClick={() => search.refetch()}>
            Retry
          </button>
        </p>
      )}
      {data?.mode === "partial" && count > 0 && (
        <p>No whole-word matches, so these contain &quot;{data.query}&quot; somewhere.</p>
      )}
      {data && count === 0 && <p>Try another word, or part of a title, tag or code.</p>}
      {data && count > 0 && (
        <ul>
          {data.results.map((e) => (
            <li key={e._id}>
              <Link href={`/entries/${e._id}`}>{e.title}</Link>
              <br />
              {e.topicId?.name ?? "No topic"} · {e.language}
              {e.tags.length > 0 && <> · {e.tags.map((t) => `#${t}`).join(" ")}</>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
