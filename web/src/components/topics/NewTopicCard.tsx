"use client";

import { useState, type FormEvent } from "react";
import { LIMITS, topicCreateSchema } from "@code-vault/shared";
import { useTopicActions } from "@/lib/vault";
import styles from "@/app/page.module.css";

/**
 * "+ New Topic" as the last card in the Library's Topics row (logged-in users only).
 * Clicking it turns the card into a name box; the new topic then shows up as a card beside it.
 */
export function NewTopicCard() {
  const { create } = useTopicActions();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState("");

  function cancel() {
    setAdding(false);
    setName("");
    setFormError("");
    create.reset();
  }

  function save(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    // The same rules as the API, so the messages match.
    const checked = topicCreateSchema.safeParse({ name });
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check the name");
      return;
    }
    create.mutate(checked.data, { onSuccess: cancel });
  }

  if (!adding) {
    return (
      <button type="button" className={styles.newTopicCard} onClick={() => setAdding(true)}>
        + New Topic
      </button>
    );
  }

  const error = formError || create.error?.message;
  return (
    <form className={styles.newTopicForm} onSubmit={save} noValidate>
      <label htmlFor="library-new-topic" className="visually-hidden">
        New topic name
      </label>
      <input
        id="library-new-topic"
        autoFocus
        placeholder="Topic name"
        value={name}
        maxLength={LIMITS.topic.nameMax}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && cancel()}
      />
      {error && (
        <p className={styles.inlineError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.newTopicButtons}>
        <button type="submit" className="btn btn-primary btn-small" disabled={create.isPending}>
          {create.isPending ? "Adding…" : "Add"}
        </button>
        <button type="button" className="btn btn-small" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
