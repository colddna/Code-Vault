"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LIMITS, topicUpdateSchema, type Topic } from "@code-vault/shared";
import { entryCount, useTopicActions } from "@/lib/vault";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import styles from "@/app/page.module.css";

/** The topic's name and description, with + Add entry, Rename and Delete for logged-in users. */
export function TopicHeader({ topic, canEdit }: { topic: Topic; canEdit: boolean }) {
  const { update, remove } = useTopicActions();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState(topic.name);
  const [description, setDescription] = useState(topic.description);
  const [formError, setFormError] = useState("");

  function startEditing() {
    setName(topic.name);
    setDescription(topic.description);
    setFormError("");
    update.reset();
    setEditing(true);
  }

  function save(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    // The same rules as the API, so the messages match.
    const checked = topicUpdateSchema.safeParse({ name, description });
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check the topic");
      return;
    }
    update.mutate({ id: topic._id, ...checked.data }, { onSuccess: () => setEditing(false) });
  }

  // The window names the entries too, since they go with the topic.
  const question =
    topic.entryCount > 0 ? `Delete ${topic.name} and its ${entryCount(topic.entryCount)}?` : `Delete ${topic.name}?`;

  function deleteTopic() {
    remove.mutate(topic._id, {
      onSuccess: () => {
        setAsking(false);
        router.push("/");
      },
    });
  }

  if (editing) {
    const error = formError || update.error?.message;
    return (
      <header className={styles.header}>
        <form className={styles.renameForm} onSubmit={save} noValidate>
          <label className="visually-hidden" htmlFor="topic-name">
            Topic name
          </label>
          <input
            id="topic-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={LIMITS.topic.nameMax}
            autoFocus
          />
          <label className="visually-hidden" htmlFor="topic-description">
            Description
          </label>
          <textarea
            id="topic-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={LIMITS.topic.descriptionMax}
            rows={2}
            placeholder="What this topic covers (optional)"
          />
          {error && (
            <p className={styles.inlineError} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary" disabled={update.isPending}>
              {update.isPending ? "Saving…" : "Save"}
            </button>
            <button type="button" className="btn" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </header>
    );
  }

  return (
    <header className={styles.header}>
      <div>
        {/* The pages above this one, as on an entry's page (Library / its topic). */}
        <p className={styles.eyebrow}>
          <Link href="/">Library</Link>
        </p>
        <h1 className={styles.title}>{topic.name}</h1>
        {topic.description && <p className={styles.lead}>{topic.description}</p>}
        <p className={styles.meta}>{entryCount(topic.entryCount)}</p>
      </div>
      {canEdit && (
        <div className={styles.actions}>
          <Link href={`/entries/new?topic=${topic._id}`} className="btn btn-primary">
            + Add entry
          </Link>
          <button className="btn" onClick={startEditing}>
            Rename
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              remove.reset();
              setAsking(true);
            }}
          >
            Delete topic
          </button>
        </div>
      )}
      <ConfirmDelete
        open={asking}
        title={question}
        confirmLabel="Yes, delete topic"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={deleteTopic}
        onClose={() => setAsking(false)}
      />
    </header>
  );
}
