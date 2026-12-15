"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session";
import { entryCount, useEntries, useTopics, useVaultAccess } from "@/lib/vault";
import { EntryGrid } from "@/components/entries/EntryGrid";
import { StatusBox } from "@/components/ui/StatusBox";
import styles from "./page.module.css";

/** Library, the home page: the topics at a glance, then the most recently updated entries. */
export default function LibraryPage() {
  const { session } = useSession();
  const { canEdit } = useVaultAccess();
  const topics = useTopics();
  const recent = useEntries();
  const firstName = session.mode === "user" ? session.user.name.split(" ")[0] : null;

  // The website's first call to the API, kept as a small health check at the bottom right of the page.
  const health = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => apiFetch<{ ok: boolean }>("/api/health", { signal }),
  });

  return (
    <>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Library</p>
          <h1 className={styles.title}>{firstName ? `Hi, ${firstName}` : "The showcase vault"}</h1>
          <p className={styles.lead}>
            {canEdit
              ? "Everything you've learned: the code, and the prompts that got you there. Search from the panel on the left."
              : "A read-only tour of one student's course notes. Search from the panel on the left, open any entry, and copy the code."}
          </p>
        </div>
        {canEdit && (
          <Link href="/entries/new" className="btn btn-primary">
            + New entry
          </Link>
        )}
      </header>

      <h2 className={styles.sectionTitle}>Topics</h2>
      {topics.isPending && <StatusBox kind="loading">Loading topics…</StatusBox>}
      {topics.isError && (
        <StatusBox kind="error" onRetry={() => topics.refetch()}>
          {topics.error.message}
        </StatusBox>
      )}
      {topics.data?.length === 0 && (
        <StatusBox kind="empty">
          {canEdit ? 'No topics yet. Add one with "+ Add topic" in the sidebar.' : "No topics yet."}
        </StatusBox>
      )}
      {topics.data && topics.data.length > 0 && (
        <>
          <ul className={styles.topicCards}>
            {topics.data.map((t) => (
              <li key={t._id}>
                <Link href={`/topics/${t._id}`} className={styles.topicCard}>
                  <strong>{t.name}</strong>
                  <span>{entryCount(t.entryCount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className={styles.sectionTitle}>Recently updated</h2>
      {recent.isPending && <StatusBox kind="loading">Loading entries…</StatusBox>}
      {recent.isError && (
        <StatusBox kind="error" onRetry={() => recent.refetch()}>
          {recent.error.message}
        </StatusBox>
      )}
      {recent.data?.length === 0 && (
        <StatusBox
          kind="empty"
          action={
            canEdit && (
              <Link href="/entries/new" className="btn btn-primary btn-small">
                + Add your first entry
              </Link>
            )
          }
        >
          {canEdit ? "No entries yet. Add your first one." : "The showcase vault is empty right now."}
        </StatusBox>
      )}
      {recent.data && recent.data.length > 0 && <EntryGrid entries={recent.data} />}

      {/* A small status pill at the bottom right of the page, after everything else (it scrolls with
          the page): grey while checking, green when connected, red with Retry when not. */}
      <div className={styles.apiFooter}>
        <p className={styles.apiStatus} data-state={health.status} role="status">
          <span className={styles.apiDot} aria-hidden="true" />
          {health.isPending && "Checking the API…"}
          {health.isSuccess && "API connected"}
          {health.isError && (
            <>
              API not reachable
              <span className={styles.apiReason}>{health.error.message}</span>
              <button type="button" className={styles.apiRetry} onClick={() => health.refetch()}>
                Retry
              </button>
            </>
          )}
        </p>
      </div>
    </>
  );
}
