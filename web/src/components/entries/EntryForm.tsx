"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LANGUAGES, today } from "@code-vault/shared";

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
  /** The parent saves. Throw an Error to show its message on the form. */
  onSubmit: (values: EntryFormValues) => Promise<void>;
};

/**
 * The form for adding and editing an entry (shared by new and edit).
 * Coming: checked with the shared zod entrySchema; topic picker from useTopics().
 */
export function EntryForm({ initial, submitLabel, cancelHref, onSubmit }: Props) {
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
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Tab inside the code box types spaces instead of leaving it (Esc, then Tab, leaves).
  const [tabTraps] = useState(true);

  const set = (field: keyof EntryFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="shell" onSubmit={submit} data-tab-traps={tabTraps}>
      <strong>EntryForm</strong> <code>components/entries/EntryForm.tsx</code>
      <p><label>Title <input value={values.title} onChange={set("title")} /></label></p>
      <p><label>Topic <select value={values.topicId} onChange={set("topicId")}><option value="">Pick a topic</option></select></label></p>
      <p>
        <label>Language{" "}
          <select value={values.language} onChange={set("language")}>
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>{" "}
        <label>Date <input type="date" value={values.date} onChange={set("date")} /></label>
      </p>
      <p><label>Code <textarea rows={6} value={values.code} onChange={set("code")} /></label></p>
      <p><label>Prompt <textarea rows={3} value={values.prompt} onChange={set("prompt")} /></label></p>
      <p><label>Notes <textarea rows={3} value={values.notes} onChange={set("notes")} /></label></p>
      <p><label>Tags <input value={values.tags} onChange={set("tags")} placeholder="jwt, express" /></label></p>
      {error && <p role="alert">{error}</p>}
      <p>
        <button type="submit" disabled={saving}>{submitLabel}</button>{" "}
        <Link href={cancelHref}>Cancel</Link>
      </p>
    </form>
  );
}
