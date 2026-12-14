"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { CopyButton } from "@/components/ui/CopyButton";

// One entry: code with Copy, the prompt with Copy, the notes, the date; Edit and Delete for users.
// Coming: useEntry(id) → GET /entries/:id; useDeleteEntry() → DELETE.
export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  return (
    <section className="shell">
      <h1>Entry</h1>
      <code>app/entries/[id]/page.tsx · EntryPage</code> · entry {id}
      <p>
        <Link href={`/entries/${id}/edit`}>Edit</Link>{" "}
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            setDeleting(true);
            setDeleteError("Deleting is not built yet");
            setDeleting(false);
          }}
        >
          Delete
        </button>
      </p>
      {deleteError && <p role="alert">{deleteError}</p>}
      <CodeBlock code={"// the entry's code"} language="js" />
      <div className="shell">
        <strong>Prompt</strong> <CopyButton text="the prompt" label="Copy prompt" />
      </div>
    </section>
  );
}
