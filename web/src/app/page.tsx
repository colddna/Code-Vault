"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session";
import { entryCount, useEntries, useTopics, useVaultAccess } from "@/lib/vault";
import { EntryGrid } from "@/components/entries/EntryGrid";
import { StatusBox } from "@/components/ui/StatusBox";

/** Library, the home page: the topics at a glance, then the most recently updated entries. */
export default function LibraryPage() {
  const { session } = useSession();
  const { canEdit } = useVaultAccess();
  const topics = useTopics();
  const recent = useEntries();
  const firstName = session.mode === "user" ? session.user.name.split(" ")[0] : null;

  // The first call from the website to the API, kept to show the two are connected.
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => apiFetch<{ ok: boolean }>("/api/health", { signal }),
  });

  return (
    <section className="shell">
      <p>Library</p>
      <h1>{firstName ? `Hi, ${firstName}` : "The showcase vault"}</h1>
      <code>app/page.tsx · LibraryPage</code>
      <p>
        {canEdit
          ? "Everything you've learned: the code, and the prompts that got you there."
          : "A read-only tour of one student's course notes. Open any entry and copy the code."}
      </p>
      {canEdit && (
        <p>
          <Link href="/entries/new">+ New entry</Link>
        </p>
      )}
      {health.isSuccess && (
        <p role="status">
          API connected: <code>GET /api/health</code> answered <code>{JSON.stringify(health.data)}</code>
        </p>
      )}
      {health.isError && <p role="alert">API not reachable: {health.error.message}</p>}

      <h2>Topics</h2>
      {topics.isPending && <StatusBox kind="loading">Loading topics…</StatusBox>}
      {topics.isError && (
        <StatusBox kind="error" onRetry={() => topics.refetch()}>
          {topics.error.message}
        </StatusBox>
      )}
      {topics.data?.length === 0 && (
        <StatusBox kind="empty">{canEdit ? "No topics yet. Add one from the sidebar." : "No topics yet."}</StatusBox>
      )}
      {topics.data && topics.data.length > 0 && (
        <ul>
          {topics.data.map((t) => (
            <li key={t._id}>
              <Link href={`/topics/${t._id}`}>
                <strong>{t.name}</strong>
              </Link>{" "}
              · {entryCount(t.entryCount)}
            </li>
          ))}
        </ul>
      )}

      <h2>Recently updated</h2>
      {recent.isPending && <StatusBox kind="loading">Loading entries…</StatusBox>}
      {recent.isError && (
        <StatusBox kind="error" onRetry={() => recent.refetch()}>
          {recent.error.message}
        </StatusBox>
      )}
      {recent.data?.length === 0 && (
        <StatusBox kind="empty" action={canEdit && <Link href="/entries/new">+ Add your first entry</Link>}>
          {canEdit ? "No entries yet. Add your first one." : "The showcase vault is empty right now."}
        </StatusBox>
      )}
      {recent.data && recent.data.length > 0 && <EntryGrid entries={recent.data} />}
    </section>
  );
}
