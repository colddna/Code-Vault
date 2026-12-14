"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchResults } from "./SearchResults";
import { TopicItem } from "./TopicItem";
import { AddTopic } from "./AddTopic";
import { WeatherBadge } from "../weather/WeatherBadge";
import { Avatar } from "../profile/Avatar";

type Props = {
  /** Small screens only: whether the slide-in panel is showing. */
  open: boolean;
  /** Called when a link inside the panel is clicked (closes it on small screens). */
  onNavigate: () => void;
};

/**
 * The sidebar: search at the top, then the topics, then weather and the user.
 * Never unmounts, so the search text and open topics survive page changes.
 * Coming: useTopics() for the topic list, and the logout button.
 */
export function KnowledgePanel({ onNavigate }: Props) {
  const [query, setQuery] = useState("");
  // Open topics: ids of the topics whose entries are showing.
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (id: string) =>
    setExpanded((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <aside className="shell" onClick={(e) => (e.target as HTMLElement).closest("a") && onNavigate()}>
      <h2><Link href="/">Code Vault</Link></h2>
      <code>components/sidebar/KnowledgePanel.tsx</code>
      <p>
        <input type="search" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </p>
      {query.trim() ? (
        <SearchResults query={query.trim()} />
      ) : (
        <>
          <TopicItem topicId="example" name="EXAMPLE TOPIC" open={expanded.includes("example")} onToggle={() => toggle("example")} />
          <AddTopic />
        </>
      )}
      <WeatherBadge />
      <p>
        <Link href="/settings"><Avatar name="You" size={24} /> Settings</Link>
      </p>
      <p>
        <Link href="/login">Log in</Link> · <Link href="/signup">Sign up</Link>
      </p>
    </aside>
  );
}
