"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useEntry, useEntryActions } from "@/lib/vault";
import { useFreshEachVisit } from "@/lib/useFreshEachVisit";
import { StatusBox } from "@/components/ui/StatusBox";
import { EntryForm } from "./EntryForm";
import styles from "@/app/page.module.css";

/**
 * Edits an entry: the same form, filled in. Saving goes back to the entry.
 * Every visit starts from the saved entry, not from unsaved changes left last time.
 */
export function EditEntry({ id }: { id: string }) {
  const visit = useFreshEachVisit();
  return <EditEntryForm key={`${id}:${visit}`} id={id} />;
}

function EditEntryForm({ id }: { id: string }) {
  const entry = useEntry(id);
  const { update } = useEntryActions();
  const router = useRouter();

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
  return (
    <>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Edit entry</p>
          <h1 className={styles.title}>{e.title}</h1>
        </div>
      </header>
      <EntryForm
        // key: if the entry changes underneath (another tab), the form starts again from it.
        key={e.updatedAt}
        initial={{
          title: e.title,
          topicId: e.topicId?._id ?? "",
          language: e.language,
          code: e.code,
          prompt: e.prompt,
          notes: e.notes,
          tags: e.tags.join(", "),
          date: e.date,
        }}
        submitLabel="Save changes"
        cancelHref={`/entries/${id}`}
        saving={update.isPending}
        saveError={update.error?.message}
        onSubmit={(data) => update.mutate({ id, ...data }, { onSuccess: () => router.push(`/entries/${id}`) })}
      />
    </>
  );
}
