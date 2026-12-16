"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { LIMITS } from "@code-vault/shared";
import { SearchResults } from "./SearchResults";
import { SortableTopics } from "./SortableTopics";
import { AddTopic } from "./AddTopic";
import { WeatherBadge } from "../weather/WeatherBadge";
import { Avatar } from "../profile/Avatar";
import { useSession } from "@/lib/session";
import { useTopics } from "@/lib/vault";
import styles from "./KnowledgePanel.module.css";

type Props = {
  /** Small screens only: whether the slide-in panel is showing. */
  open: boolean;
  /** Closes the panel on small screens: from its close button, or when a link inside it is clicked. */
  onClose: () => void;
};

/**
 * The sidebar (Knowledge Panel): search at the top, then the topics, each opening to show
 * its entries, then weather and your name. Never unmounts, so the search text and open
 * topics survive page changes.
 */
export function KnowledgePanel({ open, onClose }: Props) {
  const { session, logout } = useSession();
  const canEdit = session.mode === "user";
  const topics = useTopics();
  const [query, setQuery] = useState("");
  // Open topics: ids of the topics whose entries are showing.
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (id: string) =>
    setExpanded((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  // Any link click inside the panel means we're going somewhere: close the drawer on phones.
  const handleClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) onClose();
  };

  // Phones: opening the drawer moves the keyboard focus into it, and Esc closes it.
  // Esc in a text box or while moving a topic does that job's own thing instead.
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !open) return;
    if ((e.target as HTMLElement).closest("input, textarea, [aria-roledescription='sortable']")) return;
    onClose();
  };

  return (
    <aside className={styles.panel} data-open={open} onClick={handleClick} onKeyDown={handleKeyDown} aria-label="Knowledge Panel">
      <div className={styles.top}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoMark}>{"</>"}</span> CODE VAULT
        </Link>
        {/* Small screens only, where the panel slides over the page. */}
        <button ref={closeButton} type="button" className={styles.close} onClick={onClose} aria-label="Close topics and search">
          ✕
        </button>
      </div>

      <div className={styles.searchBox}>
        <label htmlFor="vault-search" className="visually-hidden">
          Search all entries
        </label>
        <input
          id="vault-search"
          type="search"
          placeholder="Search every entry…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          maxLength={LIMITS.searchMax}
          autoComplete="off"
        />
      </div>

      <div className={styles.scroll}>
        {query.trim() ? (
          <SearchResults query={query.trim()} />
        ) : (
          <nav aria-label="Topics">
            {topics.isPending && <p className={styles.note}>Loading topics…</p>}
            {topics.isError && (
              <div className={styles.note} role="alert">
                <p>{topics.error.message}</p>
                <button className="btn btn-small" onClick={() => topics.refetch()}>
                  Retry
                </button>
              </div>
            )}
            {topics.data?.length === 0 && <p className={styles.note}>No topics yet.</p>}
            {topics.data && (
              <SortableTopics topics={topics.data} expanded={expanded} onToggle={toggle} canEdit={canEdit} />
            )}
            {canEdit && topics.data && <AddTopic />}
          </nav>
        )}
      </div>

      {/* Weather for the city chosen in Settings (logged-in users; empty until a city is set). */}
      {session.mode === "user" && (
        <div className={styles.footerWeather}>
          <WeatherBadge />
        </div>
      )}
      <div className={styles.footer}>
        {session.mode === "user" ? (
          <>
            <Link href="/settings" className={styles.who} title="Settings">
              <Avatar name={session.user.name} size={24} /> {session.user.name}
            </Link>
            <button className={styles.footerButton} onClick={logout}>
              Log out
            </button>
          </>
        ) : (
          <>
            <Link href="/settings" className={styles.who} title="Settings">
              <span aria-hidden="true">⚙</span> Guest
            </Link>
            <Link href="/login" className={styles.footerButton}>
              Log in
            </Link>
            <Link href="/signup" className={styles.footerButton}>
              Sign up
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}
