"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchResults } from "./SearchResults";
import { TopicItem } from "./TopicItem";
import { AddTopic } from "./AddTopic";
import { WeatherBadge } from "../weather/WeatherBadge";
import { Avatar } from "../profile/Avatar";
import { useSession } from "@/lib/session";
import { useTopics } from "@/lib/vault";
import { LIMITS } from "@code-vault/shared";

type Props = {
  /** Small screens only: whether the slide-in panel is showing. */
  open: boolean;
  /** Called when a link inside the panel is clicked (closes it on small screens). */
  onNavigate: () => void;
};

/**
 * The sidebar: search at the top, then the topics, then weather and the user.
 * Never unmounts, so the search text and open topics survive page changes.
 */
export function KnowledgePanel({ onNavigate }: Props) {
  const { session, logout } = useSession();
  const name = session.mode === "user" ? session.user.name : "Guest";
  const canEdit = session.mode === "user";
  const topics = useTopics();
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
        <input
          type="search"
          placeholder="Search…"
          aria-label="Search your entries"
          value={query}
          maxLength={LIMITS.searchMax}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
        />
      </p>
      {query.trim() ? (
        <SearchResults query={query.trim()} />
      ) : (
        <>
          {topics.isPending && <p>Loading topics…</p>}
          {topics.isError && (
            <p role="alert">
              {topics.error.message}{" "}
              <button type="button" onClick={() => topics.refetch()}>
                Retry
              </button>
            </p>
          )}
          <ul>
            {topics.data?.map((t) => (
              <TopicItem
                key={t._id}
                topic={t}
                open={expanded.includes(t._id)}
                onToggle={() => toggle(t._id)}
                canEdit={canEdit}
              />
            ))}
          </ul>
          {canEdit && <AddTopic />}
        </>
      )}
      <WeatherBadge />
      <p>
        <Link href="/settings"><Avatar name={name} size={24} /> {name} · Settings</Link>
      </p>
      <p>
        {session.mode === "user" ? (
          <button type="button" onClick={logout}>Log out</button>
        ) : (
          // Guests: make an account, or leave guest mode (back to the login page).
          <><Link href="/signup">Sign up</Link> · <button type="button" onClick={logout}>Leave guest mode</button></>
        )}
      </p>
    </aside>
  );
}
