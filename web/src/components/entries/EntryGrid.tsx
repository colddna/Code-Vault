import Link from "next/link";

/**
 * Entry cards (title, language, tags, date), each linking to its entry.
 * Coming: the cards from the API's EntryCard list.
 */
export function EntryGrid() {
  return (
    <div className="shell">
      <strong>EntryGrid</strong> <code>components/entries/EntryGrid.tsx</code>
      <p><Link href="/entries/example">Example entry</Link> · js · #example · 2026-12-13</p>
    </div>
  );
}
