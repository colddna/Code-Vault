"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LIMITS, topicCreateSchema } from "@code-vault/shared";
import { useTopicActions } from "@/lib/vault";
import styles from "./KnowledgePanel.module.css";

/** "+ New Topic" at the bottom of the sidebar (logged-in users only). The new topic opens straight away. */
export function AddTopic() {
  const { create } = useTopicActions();
  const router = useRouter();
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
    create.mutate(checked.data, {
      onSuccess: (topic) => {
        cancel();
        router.push(`/topics/${topic._id}`);
      },
    });
  }

  if (!adding) {
    return (
      <button className={styles.addTopic} onClick={() => setAdding(true)}>
        + New Topic
      </button>
    );
  }

  const error = formError || create.error?.message;
  return (
    <form className={styles.addTopicForm} onSubmit={save} noValidate>
      <label htmlFor="new-topic" className="visually-hidden">
        New topic name
      </label>
      <input
        id="new-topic"
        autoFocus
        placeholder="e.g. Express & MongoDB"
        value={name}
        maxLength={LIMITS.topic.nameMax}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && cancel()}
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.addTopicButtons}>
        <button type="submit" className="btn btn-primary btn-small" disabled={create.isPending}>
          {create.isPending ? "Adding…" : "Add"}
        </button>
        <button type="button" className={styles.linkButton} onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
