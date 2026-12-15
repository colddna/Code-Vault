"use client";

import Link from "next/link";
import type { EntryCard } from "@code-vault/shared";
import { useEntryDate } from "@/lib/useEntryDate";
import styles from "../ui/ui.module.css";

/** Entry cards: language and topic, title, the first lines of the code, then the date and tags. Each opens its entry. */
export function EntryGrid({ entries, showTopic = true }: { entries: EntryCard[]; showTopic?: boolean }) {
  const shownDate = useEntryDate();
  return (
    <ul className={styles.grid}>
      {entries.map((e) => (
        <li key={e._id}>
          <Link href={`/entries/${e._id}`} className={styles.card}>
            <span className={styles.cardTop}>
              <span className={styles.lang}>{e.language}</span>
              {showTopic && e.topicId && <span className={styles.cardTopic}>{e.topicId.name}</span>}
            </span>
            <span className={styles.cardTitle}>{e.title}</span>
            <code className={styles.preview}>{e.preview}</code>
            <span className={styles.tags}>
              <time className={styles.tag} dateTime={shownDate(e.date).iso}>
                {shownDate(e.date).text}
              </time>
              {e.tags.map((t) => (
                <span key={t} className={styles.tag}>
                  #{t}
                </span>
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
