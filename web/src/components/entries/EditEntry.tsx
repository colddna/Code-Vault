"use client";

import { EntryForm } from "./EntryForm";

/**
 * Edits an entry: the same form, filled in.
 * Coming: useEntry(id) → GET /entries/:id, then useUpdateEntry() → PUT
 */
export function EditEntry({ id }: { id: string }) {
  return (
    <div className="shell">
      <strong>EditEntry</strong> <code>components/entries/EditEntry.tsx</code> · entry {id}
      <EntryForm
        submitLabel="Save changes"
        cancelHref={`/entries/${id}`}
        onSubmit={async () => {
          throw new Error("Editing entries is not built yet");
        }}
      />
    </div>
  );
}
