"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { EntryGrid } from "@/components/entries/EntryGrid";
import { StatusBox } from "@/components/ui/StatusBox";

// Library: topic cards and the most recently updated entries.
// Coming: useTopics() → topic cards; useEntries() → recent entries.
export default function LibraryPage() {
  // The first real call from the website to the API: proves the two are connected.
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => apiFetch<{ ok: boolean }>("/api/health", { signal }),
  });

  return (
    <section className="shell">
      <h1>Library</h1>
      <code>app/page.tsx · LibraryPage</code>
      {health.isPending && <StatusBox kind="loading">Checking the API…</StatusBox>}
      {health.isError && (
        <StatusBox kind="error" onRetry={() => health.refetch()}>
          API not reachable: {health.error.message}
        </StatusBox>
      )}
      {health.isSuccess && (
        <p role="status">
          API connected: <code>GET /api/health</code> answered <code>{JSON.stringify(health.data)}</code>
        </p>
      )}
      <p>Topic cards and your most recently updated entries.</p>
      <EntryGrid />
      <StatusBox kind="empty">No entries yet. Add your first one.</StatusBox>
    </section>
  );
}
