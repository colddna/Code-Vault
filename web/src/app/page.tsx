import { EntryGrid } from "@/components/entries/EntryGrid";
import { StatusBox } from "@/components/ui/StatusBox";

// Library: topic cards and the most recently updated entries.
// Coming: useTopics() → topic cards; useEntries() → recent entries.
export default function LibraryPage() {
  return (
    <section className="shell">
      <h1>Library</h1>
      <code>app/page.tsx · LibraryPage</code>
      <p>Topic cards and your most recently updated entries.</p>
      <EntryGrid />
      <StatusBox kind="empty">No entries yet. Add your first one.</StatusBox>
    </section>
  );
}
