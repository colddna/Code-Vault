"use client";

import { useSearchParams } from "next/navigation";
import { EntryForm } from "./EntryForm";

/**
 * Adds an entry. The ?topic= in the URL picks the topic in advance.
 * Coming: useCreateEntry() → POST /api/entries
 */
export function NewEntry() {
  const topicId = useSearchParams().get("topic") ?? "";
  return (
    <div className="shell">
      <strong>NewEntry</strong> <code>components/entries/NewEntry.tsx</code>
      <EntryForm
        initial={{ topicId }}
        submitLabel="Save entry"
        cancelHref="/"
        onSubmit={async () => {
          throw new Error("Saving entries is not built yet");
        }}
      />
    </div>
  );
}
