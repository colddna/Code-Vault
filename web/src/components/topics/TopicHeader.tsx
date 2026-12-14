"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * The topic's name and description, with Rename and Delete for users.
 * Coming: useUpdateTopic() · useDeleteTopic()
 */
export function TopicHeader({ topicId }: { topicId: string }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="shell">
      <strong>TopicHeader</strong> <code>components/topics/TopicHeader.tsx</code> · topic {topicId}
      <p>
        <button type="button" onClick={() => setEditing((e) => !e)}>{editing ? "Cancel" : "Rename"}</button>{" "}
        <Link href={`/entries/new?topic=${topicId}`}>+ Add entry</Link>
      </p>
    </div>
  );
}
