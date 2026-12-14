"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LIMITS, topicCreateSchema } from "@code-vault/shared";
import { useTopicActions } from "@/lib/vault";

/** "+ Add topic" at the bottom of the sidebar (logged-in users only). The new topic opens straight away. */
export function AddTopic() {
  const { create } = useTopicActions();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState("");

  function close() {
    setAdding(false);
    setName("");
    setFormError("");
    create.reset();
  }

  function save(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const checked = topicCreateSchema.safeParse({ name });
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check the name");
      return;
    }
    create.mutate(checked.data, {
      onSuccess: (topic) => {
        close();
        router.push(`/topics/${topic._id}`);
      },
    });
  }

  if (!adding) {
    return (
      <p>
        <button type="button" onClick={() => setAdding(true)}>
          + Add topic
        </button>
      </p>
    );
  }

  const error = formError || create.error?.message;
  return (
    <form onSubmit={save} noValidate>
      <p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Topic name"
          aria-label="New topic name"
          maxLength={LIMITS.topic.nameMax}
          autoFocus
        />{" "}
        <button type="submit" disabled={create.isPending}>
          {create.isPending ? "Adding…" : "Add"}
        </button>{" "}
        <button type="button" onClick={close}>
          Cancel
        </button>
      </p>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
