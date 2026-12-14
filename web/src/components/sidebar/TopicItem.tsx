"use client";

import Link from "next/link";

type Props = { topicId: string; name: string; open: boolean; onToggle: () => void };

/**
 * One topic in the sidebar. Opens to show its entries.
 * Coming: when open, useEntries(topicId) → GET /entries?topic=id
 */
export function TopicItem({ topicId, name, open, onToggle }: Props) {
  return (
    <div className="shell">
      <button type="button" onClick={onToggle}>{open ? "▾" : "▸"} {name}</button>{" "}
      <code>components/sidebar/TopicItem.tsx</code>
      {open && (
        <ul>
          <li><Link href="/entries/example">Example entry</Link></li>
          <li><Link href={`/topics/${topicId}`}>All entries in this topic</Link></li>
          <li><Link href={`/entries/new?topic=${topicId}`}>+ Add entry</Link></li>
        </ul>
      )}
    </div>
  );
}
