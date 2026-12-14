"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEntryActions } from "@/lib/vault";
import { EntryForm } from "./EntryForm";

/** Adds an entry, then opens it. The ?topic= in the URL picks the topic in advance. */
export function NewEntry() {
  const topicId = useSearchParams().get("topic") ?? "";
  const { create } = useEntryActions();
  const router = useRouter();
  return (
    <EntryForm
      initial={{ topicId }}
      submitLabel="Save entry"
      cancelHref={topicId ? `/topics/${topicId}` : "/"}
      saving={create.isPending}
      saveError={create.error?.message}
      onSubmit={(data) => create.mutate(data, { onSuccess: (entry) => router.push(`/entries/${entry._id}`) })}
    />
  );
}
