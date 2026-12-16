"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { entryCount, useEntries, useTopics, useVaultAccess } from "@/lib/vault";
import { EntryGrid } from "@/components/entries/EntryGrid";
import { StatusBox } from "@/components/ui/StatusBox";
import { NewTopicCard } from "@/components/topics/NewTopicCard";
import styles from "./page.module.css";

/** Library, the home page: the topics at a glance, then the most recently updated entries. */
export default function LibraryPage() {
  const { canEdit } = useVaultAccess();
  const topics = useTopics();
  const recent = useEntries();
  const hasTopics = (topics.data?.length ?? 0) > 0;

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
          <h1 className={styles.title}>{canEdit ? "Your Vault" : "The showcase vault"}</h1>
          <p className={styles.lead}>
            {canEdit
              ? "Everything: The Code, The Prompts, The Notes"
              : "A read-only tour of one student's course notes. Search from the panel on the left, open any entry, and copy the code."}
          </p>
        </div>
      </header>

      <h2 className={styles.sectionTitle}>Topics</h2>
      {topics.isPending && <StatusBox kind="loading">Loading topics…</StatusBox>}
      {topics.isError && (
        <StatusBox kind="error" onRetry={() => topics.refetch()}>
          {topics.error.message}
        </StatusBox>
      )}
      {topics.data?.length === 0 && !canEdit && <StatusBox kind="empty">No topics yet.</StatusBox>}
      {/* A logged-in user always has the "+ New Topic" card last; with no topics it's the only card. */}
      {topics.data && (topics.data.length > 0 || canEdit) && (
        <ul className={styles.topicCards}>
          {topics.data.map((t) => (
            <li key={t._id}>
              <Link href={`/topics/${t._id}`} className={styles.topicCard}>
                <strong>{t.name}</strong>
                <span>{entryCount(t.entryCount)}</span>
              </Link>
            </li>
          ))}
          {canEdit && (
            <li>
              <NewTopicCard />
            </li>
          )}
        </ul>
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
            // An entry needs a topic, so the button waits until there is one.
            canEdit &&
            hasTopics && (
              <Link href="/entries/new" className="btn btn-primary btn-small">
                + Add your first entry
              </Link>
            )
          }
        >
          {!canEdit
            ? "The showcase vault is empty right now."
            : hasTopics
              ? "No entries yet. Add your first one."
              : 'No entries yet. Start with "+ New Topic" above.'}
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
        <span className={styles.version}>Website {process.env.NEXT_PUBLIC_COMMIT}</span>
      </div>
    </>
  );
}
