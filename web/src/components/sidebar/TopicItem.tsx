"use client";

import Link from "next/link";
import type { Topic } from "@code-vault/shared";
import { useEntries } from "@/lib/vault";

type Props = { topic: Topic; open: boolean; onToggle: () => void; canEdit: boolean };

/** One topic in the sidebar: its name and count. Opened, it lists its entries (loaded only then). */
export function TopicItem({ topic, open, onToggle, canEdit }: Props) {
  const entries = useEntries(topic._id, { enabled: open });
  return (
    <li>
      <button type="button" onClick={onToggle} aria-expanded={open}>
        {open ? "▾" : "▸"} {topic.name} ({topic.entryCount})
      </button>
      {open && (
        <ul>
          {entries.isPending && <li>Loading…</li>}
          {entries.isError && (
            <li role="alert">
              {entries.error.message}{" "}
              <button type="button" onClick={() => entries.refetch()}>
                Retry
              </button>
            </li>
          )}
          {entries.data?.map((e) => (
            <li key={e._id}>
              <Link href={`/entries/${e._id}`}>{e.title}</Link>
            </li>
          ))}
          <li>
            <Link href={`/topics/${topic._id}`}>All entries in {topic.name}</Link>
          </li>
          {canEdit && (
            <li>
              <Link href={`/entries/new?topic=${topic._id}`}>+ Add entry</Link>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}
