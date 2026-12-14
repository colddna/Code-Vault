import Link from "next/link";
import type { EntryCard } from "@code-vault/shared";

/** Entry cards: title, topic, language, tags, date and the first lines of the code, each linking to its entry. */
export function EntryGrid({ entries, showTopic = true }: { entries: EntryCard[]; showTopic?: boolean }) {
  return (
    <ul className="shell">
      {entries.map((e) => (
        <li key={e._id}>
          <p>
            <Link href={`/entries/${e._id}`}>
              <strong>{e.title}</strong>
            </Link>
            {showTopic && e.topicId && <> · {e.topicId.name}</>} · {e.language} · {e.date}
            {e.tags.length > 0 && <> · {e.tags.map((t) => `#${t}`).join(" ")}</>}
          </p>
          <pre>{e.preview}</pre>
        </li>
      ))}
    </ul>
  );
}
