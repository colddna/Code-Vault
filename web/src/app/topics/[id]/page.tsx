"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEntries, useTopics, useVaultAccess } from "@/lib/vault";
import { useFreshEachVisit } from "@/lib/useFreshEachVisit";
import { TopicHeader } from "@/components/topics/TopicHeader";
import { EntryGrid } from "@/components/entries/EntryGrid";
import { StatusBox } from "@/components/ui/StatusBox";

/** One topic: its entries as cards, with rename and delete for logged-in users. */
export default function TopicPage() {
  const { id } = useParams<{ id: string }>();
  const { canEdit } = useVaultAccess();
  const topics = useTopics();
  const topic = topics.data?.find((t) => t._id === id);
  // Only asked for once the topic is known to exist (and to be this person's, or the showcase's).
  const entries = useEntries(id, { enabled: Boolean(topic) });
  const visit = useFreshEachVisit();

  if (topics.isPending) return <StatusBox kind="loading">Loading topic…</StatusBox>;
  if (topics.isError) {
    return (
      <StatusBox kind="error" onRetry={() => topics.refetch()}>
        {topics.error.message}
      </StatusBox>
    );
  }
  if (!topic) {
    return (
      <StatusBox
        kind="empty"
        action={
          <Link href="/" className="btn btn-small">
            Back to the Library
          </Link>
        }
      >
        That topic doesn&apos;t exist (it may have been deleted).
      </StatusBox>
    );
  }

  return (
    <>
      {/* key: another topic, or coming back to this one, starts with a fresh header (not mid-rename). */}
      <TopicHeader key={`${topic._id}:${visit}`} topic={topic} canEdit={canEdit} />
      {entries.isPending && <StatusBox kind="loading">Loading entries…</StatusBox>}
      {entries.isError && (
        <StatusBox kind="error" onRetry={() => entries.refetch()}>
          {entries.error.message}
        </StatusBox>
      )}
      {entries.data?.length === 0 && (
        <StatusBox
          kind="empty"
          action={
            canEdit && (
              <Link href={`/entries/new?topic=${topic._id}`} className="btn btn-primary btn-small">
                + Add the first entry
              </Link>
            )
          }
        >
          No entries in {topic.name} yet.
        </StatusBox>
      )}
      {entries.data && entries.data.length > 0 && <EntryGrid entries={entries.data} showTopic={false} />}
    </>
  );
}
