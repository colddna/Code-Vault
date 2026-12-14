"use client";

import { useParams } from "next/navigation";
import { TopicHeader } from "@/components/topics/TopicHeader";
import { EntryGrid } from "@/components/entries/EntryGrid";

// All entries in one topic.
// Coming: useTopics() → this topic; useEntries(id) → its entries.
export default function TopicPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <section className="shell">
      <h1>Topic</h1>
      <code>app/topics/[id]/page.tsx · TopicPage</code>
      <TopicHeader topicId={id} />
      <EntryGrid />
    </section>
  );
}
