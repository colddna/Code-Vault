"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@/lib/api";
import { useEntry, useEntryActions, useVaultAccess } from "@/lib/vault";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusBox } from "@/components/ui/StatusBox";

/** One entry: the code and the prompt (each with Copy), the notes and the date; Edit and Delete for users. */
export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  const { canEdit } = useVaultAccess();
  const entry = useEntry(id);
  const { remove } = useEntryActions();
  const router = useRouter();

  if (entry.isPending) return <StatusBox kind="loading">Loading the entry…</StatusBox>;
  if (entry.isError) {
    if (entry.error instanceof ApiError && (entry.error.status === 404 || entry.error.status === 400)) {
      return (
        <StatusBox kind="empty" action={<Link href="/">Back to the Library</Link>}>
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
    if (!window.confirm(`Delete "${e.title}"? This can't be undone.`)) return;
    remove.mutate(e._id, { onSuccess: () => router.push(topic ? `/topics/${topic._id}` : "/") });
  }

  return (
    <article className="shell">
      <p>
        <Link href="/">Library</Link>
        {topic && (
          <>
            {" "}
            / <Link href={`/topics/${topic._id}`}>{topic.name}</Link>
          </>
        )}
      </p>
      <h1>{e.title}</h1>
      <p>
        {e.language} · {e.date}
        {e.tags.length > 0 && <> · {e.tags.map((t) => `#${t}`).join(" ")}</>}
      </p>
      {canEdit && (
        <p>
          <Link href={`/entries/${e._id}/edit`}>Edit</Link>{" "}
          <button type="button" onClick={deleteEntry} disabled={remove.isPending}>
            {remove.isPending ? "Deleting…" : "Delete"}
          </button>
        </p>
      )}
      {remove.error && <p role="alert">{remove.error.message}</p>}

      <CodeBlock code={e.code} language={e.language} />

      {e.prompt && (
        <section>
          <h2>
            Prompt <CopyButton text={e.prompt} label="Copy prompt" />
          </h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{e.prompt}</p>
        </section>
      )}
      {e.notes && (
        <section>
          <h2>Notes</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{e.notes}</p>
        </section>
      )}
    </article>
  );
}
