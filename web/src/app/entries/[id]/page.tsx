"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useEntryDate } from "@/lib/useEntryDate";
import { useEntry, useEntryActions, useVaultAccess } from "@/lib/vault";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBox } from "@/components/ui/StatusBox";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import styles from "../../page.module.css";

/** One entry: the code (with Copy), the prompt that produced it (with Copy), and the notes. */
export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  const { canEdit } = useVaultAccess();
  const entry = useEntry(id);
  const { remove } = useEntryActions();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const shownDate = useEntryDate();

  if (entry.isPending) return <StatusBox kind="loading">Loading entry…</StatusBox>;
  if (entry.isError) {
    if (entry.error instanceof ApiError && (entry.error.status === 404 || entry.error.status === 400)) {
      return (
        <StatusBox
          kind="empty"
          action={
            <Link href="/" className="btn btn-small">
              Back to the Library
            </Link>
          }
        >
          That entry doesn&apos;t exist (it may have been deleted).
        </StatusBox>
      );
    }
    return (
      <StatusBox kind="error" onRetry={() => entry.refetch()}>
        {entry.error.message}
      </StatusBox>
    );
  }

  const e = entry.data;
  const topic = e.topicId;

  function deleteEntry() {
    remove.mutate(e._id, {
      onSuccess: () => {
        setAsking(false);
        router.push(topic ? `/topics/${topic._id}` : "/");
      },
    });
  }

  return (
    <article>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            <Link href="/">Library</Link>
            {topic && (
              <>
                {" / "}
                <Link href={`/topics/${topic._id}`}>{topic.name}</Link>
              </>
            )}
          </p>
          <h1 className={styles.title}>{e.title}</h1>
          <p className={styles.meta}>
            <span className={styles.lang}>{e.language}</span>
            <time dateTime={shownDate(e.date).iso}>{shownDate(e.date).text}</time>
          </p>
        </div>
        {canEdit && (
          <div className={styles.actions}>
            <Link href={`/entries/${e._id}/edit`} className="btn">
              Edit
            </Link>
            <button
              className="btn btn-danger"
              onClick={() => {
                remove.reset();
                setAsking(true);
              }}
            >
              Delete
            </button>
          </div>
        )}
        <ConfirmDelete
          open={asking}
          title="Delete this entry?"
          confirmLabel="Yes, delete entry"
          busy={remove.isPending}
          error={remove.error?.message}
          onConfirm={deleteEntry}
          onClose={() => setAsking(false)}
        />
      </header>

      <CodeBlock code={e.code} language={e.language} />

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2>Prompt</h2>
          {/* The prompt sits on a light background, so its Copy button uses the normal button style. */}
          {e.prompt && (
            <span className="copy-light">
              <CopyButton text={e.prompt} label="Copy prompt" />
            </span>
          )}
        </div>
        {e.prompt ? (
          <p className={`${styles.prose} ${styles.promptBox}`}>{e.prompt}</p>
        ) : (
          <p className={styles.empty}>No prompt saved for this entry.</p>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2>Notes</h2>
        </div>
        {e.notes ? <p className={styles.prose}>{e.notes}</p> : <p className={styles.empty}>No notes yet.</p>}
      </section>

      {e.tags.length > 0 && (
        <section className={styles.section}>
          <div className={styles.tags}>
            {e.tags.map((t) => (
              <span key={t} className={styles.tag}>
                #{t}
              </span>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
