"use client";

import Link from "next/link";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { entryCreateSchema, LANGUAGES, LIMITS, today, type EntryCreateData } from "@code-vault/shared";
import { useTopics } from "@/lib/vault";

/** What the form holds while typing: all text, as the inputs give it. */
export type EntryFormValues = {
  title: string;
  topicId: string;
  language: string;
  code: string;
  prompt: string;
  notes: string;
  tags: string;
  date: string;
};

type Props = {
  initial?: Partial<EntryFormValues>;
  submitLabel: string;
  cancelHref: string;
  /** Called with the checked values. The parent saves them. */
  onSubmit: (data: EntryCreateData) => void;
  saving: boolean;
  /** The API's answer when saving failed. */
  saveError?: string;
};

const { entry } = LIMITS;

/**
 * The form for adding and editing an entry (shared by new and edit). Checked with the same zod
 * schema as the API, so a mistake shows the API's message without a trip to the server.
 */
export function EntryForm({ initial, submitLabel, cancelHref, onSubmit, saving, saveError }: Props) {
  const topics = useTopics();
  const [values, setValues] = useState<EntryFormValues>({
    title: "",
    topicId: "",
    language: "js",
    code: "",
    prompt: "",
    notes: "",
    tags: "",
    date: today(), // the drop-down calendar starts on today for a new entry
    ...initial,
  });
  const [formError, setFormError] = useState("");

  const set = (field: keyof EntryFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  // Tab inside the code box types two spaces instead of jumping to the next field.
  // Esc, then Tab, still leaves the box, so keyboard users are never stuck in it.
  const [tabTyping, setTabTyping] = useState(true);
  function onCodeKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Escape") {
      setTabTyping(false);
      return;
    }
    if (e.key !== "Tab" || e.shiftKey || !tabTyping) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setRangeText("  ", el.selectionStart, el.selectionEnd, "end");
    setValues((v) => ({ ...v, code: el.value }));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const checked = entryCreateSchema.safeParse(values);
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check the form");
      return;
    }
    setFormError("");
    onSubmit(checked.data);
  }

  const error = formError || saveError;

  return (
    <form className="shell" onSubmit={submit} noValidate>
      <p>
        <label>
          Title <input value={values.title} onChange={set("title")} maxLength={entry.titleMax} />
        </label>
      </p>
      <p>
        <label>
          Topic{" "}
          <select value={values.topicId} onChange={set("topicId")}>
            <option value="">{topics.isPending ? "Loading topics…" : "Pick a topic"}</option>
            {topics.data?.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {topics.isError && <> Couldn&apos;t load your topics: {topics.error.message}</>}
      </p>
      <p>
        <label>
          Language{" "}
          <select value={values.language} onChange={set("language")}>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>{" "}
        <label>
          Date <input type="date" value={values.date} onChange={set("date")} />
        </label>
      </p>
      <p>
        <label>
          Code{" "}
          <textarea
            rows={10}
            value={values.code}
            onChange={set("code")}
            onKeyDown={onCodeKeyDown}
            onFocus={() => setTabTyping(true)}
            spellCheck={false}
            placeholder="Paste the code here"
          />
        </label>
        <br />
        Tab types two spaces in the code box. Press Esc, then Tab, to move on.
      </p>
      <p>
        <label>
          Prompt{" "}
          <textarea rows={3} value={values.prompt} onChange={set("prompt")} maxLength={entry.promptMax} placeholder="The prompt you used to get this code" />
        </label>
      </p>
      <p>
        <label>
          Notes{" "}
          <textarea rows={3} value={values.notes} onChange={set("notes")} maxLength={entry.notesMax} placeholder="What you learned" />
        </label>
      </p>
      <p>
        <label>
          Tags <input value={values.tags} onChange={set("tags")} placeholder="jwt, express" />
        </label>{" "}
        Separated by commas, up to {entry.tagsMax}.
      </p>
      {error && <p role="alert">{error}</p>}
      <p>
        <button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>{" "}
        <Link href={cancelHref}>Cancel</Link>
      </p>
    </form>
  );
}
