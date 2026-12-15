"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Topic } from "@code-vault/shared";
import { useEntries } from "@/lib/vault";
import styles from "./KnowledgePanel.module.css";

type Props = { topic: Topic; open: boolean; onToggle: () => void; canEdit: boolean };

/**
 * One topic in the sidebar: its name and count. Opened, it lists its entries (loaded only then).
 * Logged-in users get a handle on the left to drag it up or down (see SortableTopics).
 */
export function TopicItem({ topic, open, onToggle, canEdit }: Props) {
  const entries = useEntries(topic._id, { enabled: open });
  const pathname = usePathname();
  const listId = `topic-${topic._id}`;
  // Outside SortableTopics' drag-and-drop (a guest's list) this is switched off.
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: topic._id,
    disabled: !canEdit,
  });

  return (
    <li
      ref={setNodeRef}
      className={styles.topicItem}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-dragging={isDragging}
    >
      <div className={styles.topicRow}>
        {canEdit && (
          <button
            ref={setActivatorNodeRef}
            type="button"
            className={styles.handle}
            aria-label={`Move ${topic.name}`}
            title="Drag to reorder"
            {...attributes}
            {...listeners}
          >
            <span aria-hidden="true">⠿</span>
          </button>
        )}
        <button
          className={styles.topicButton}
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={listId}
          data-active={pathname === `/topics/${topic._id}`}
        >
          <span className={styles.chevron} aria-hidden="true">
            {open ? "▾" : "▸"}
          </span>
          <span className={styles.topicName}>{topic.name}</span>
          <span className={styles.count}>{topic.entryCount}</span>
        </button>
      </div>

      {open && (
        <ul id={listId} className={styles.entryList}>
          {entries.isPending && <li className={styles.note}>Loading…</li>}
          {entries.isError && (
            <li className={styles.note} role="alert">
              {entries.error.message}{" "}
              <button className={styles.linkButton} onClick={() => entries.refetch()}>
                Retry
              </button>
            </li>
          )}
          {entries.data?.length === 0 && <li className={styles.note}>No entries yet.</li>}
          {entries.data?.map((e) => (
            <li key={e._id}>
              <Link href={`/entries/${e._id}`} className={styles.entryLink} data-active={pathname === `/entries/${e._id}`}>
                {e.title}
              </Link>
            </li>
          ))}
          <li className={styles.topicActions}>
            <Link href={`/topics/${topic._id}`} className={styles.smallLink}>
              Open topic →
            </Link>
            {canEdit && (
              <Link href={`/entries/new?topic=${topic._id}`} className={styles.smallLink}>
                + Add entry
              </Link>
            )}
          </li>
        </ul>
      )}
    </li>
  );
}
