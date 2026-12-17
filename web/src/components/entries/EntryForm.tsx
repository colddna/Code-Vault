"use client";

import Link from "next/link";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { entryCreateSchema, LANGUAGES, LIMITS, today, type EntryCreateData } from "@code-vault/shared";
import { useTopics } from "@/lib/vault";
import { fieldErrors, focusFirstError, type FieldErrors } from "@/lib/fieldErrors";
import styles from "./EntryForm.module.css";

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
  // A problem shows under its own field, and clears as soon as that field is edited.
  const [fieldErrs, setFieldErrs] = useState<FieldErrors>({});

  const set = (field: keyof EntryFormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setFieldErrs((errs) => (errs[field] ? { ...errs, [field]: undefined } : errs));
  };

  // The input's name and error attributes, and the message shown under it.
  const field = (name: keyof EntryFormValues) => ({
    name,
    "aria-invalid": !!fieldErrs[name],
    "aria-describedby": fieldErrs[name] ? `entry-${name}-error` : undefined,
  });
  const errorUnder = (name: keyof EntryFormValues) =>
    fieldErrs[name] && (
      <span id={`entry-${name}-error`} className={styles.fieldError}>
        {fieldErrs[name]}
      </span>
    );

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

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const checked = entryCreateSchema.safeParse(values);
    if (!checked.success) {
      // Every problem at once, each under its field; the cursor jumps to the first one,
      // which scrolls it into view (the Save button can be far below the Title field).
      const errs = fieldErrors(checked.error, values);
      setFieldErrs(errs);
      focusFirstError(e.currentTarget, errs);
      return;
    }
    setFieldErrs({});
    onSubmit(checked.data);
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className={styles.wide}>
        <span>
          Title <span className={styles.req}>*</span>
        </span>
        <input
          {...field("title")}
          value={values.title}
          onChange={set("title")}
          maxLength={entry.titleMax}
          placeholder="e.g. Long press to mark a task done"
        />
        {errorUnder("title")}
      </label>

      <label>
        <span>
          Topic <span className={styles.req}>*</span>
        </span>
        <select {...field("topicId")} value={values.topicId} onChange={set("topicId")}>
          <option value="">{topics.isPending ? "Loading topics…" : "Choose a topic…"}</option>
          {topics.data?.map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
        {errorUnder("topicId")}
        {topics.isError && (
          <span className={styles.hint} role="alert">
            Couldn&apos;t load your topics: {topics.error.message}{" "}
            <button type="button" className="btn btn-small" onClick={() => topics.refetch()}>
              Retry
            </button>
          </span>
        )}
        {topics.data?.length === 0 && (
          <span className={styles.hint} role="status">
            You don&apos;t have any topics yet. Add one with &quot;+ New Topic&quot; in the sidebar first.
          </span>
        )}
      </label>

      <div className={styles.row}>
        <label>
          Language
          <select {...field("language")} value={values.language} onChange={set("language")}>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          {errorUnder("language")}
        </label>
        <label>
          Date
          {/* The calendar greys out days the API would refuse: before 1970, or after today. */}
          <input
            type="date"
            {...field("date")}
            value={values.date}
            onChange={set("date")}
            min={LIMITS.entry.dateMin}
            max={today()}
          />
          {errorUnder("date")}
        </label>
      </div>

      <label className={styles.wide}>
        <span>
          Code <span className={styles.req}>*</span>
        </span>
        <span className={styles.hint}>Tab types two spaces here. Press Esc, then Tab, to move on.</span>
        <textarea
          {...field("code")}
          className={styles.code}
          value={values.code}
          onChange={set("code")}
          onKeyDown={onCodeKeyDown}
          onFocus={() => setTabTyping(true)}
          rows={12}
          spellCheck={false}
          placeholder="Paste the code here"
        />
        {errorUnder("code")}
      </label>

      <label className={styles.wide}>
        Prompt
        <span className={styles.hint}>The prompt you used to get this code.</span>
        <textarea {...field("prompt")} value={values.prompt} onChange={set("prompt")} rows={4} maxLength={entry.promptMax} />
        {errorUnder("prompt")}
      </label>

      <label className={styles.wide}>
        Notes
        <span className={styles.hint}>What it does and when to use it.</span>
        <textarea {...field("notes")} value={values.notes} onChange={set("notes")} rows={4} maxLength={entry.notesMax} />
        {errorUnder("notes")}
      </label>

      <label className={styles.wide}>
        Tags
        <span className={styles.hint}>Separate with commas, e.g. auth, jwt, express (up to {entry.tagsMax})</span>
        <input {...field("tags")} value={values.tags} onChange={set("tags")} />
        {errorUnder("tags")}
      </label>

      {/* Problems with a field show under that field. This is for the API's answer when saving fails. */}
      {saveError && (
        <p className={`${styles.error} ${styles.wide}`} role="alert">
          {saveError}
        </p>
      )}

      <div className={`${styles.buttons} ${styles.wide}`}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        <Link href={cancelHref} className="btn">
          Cancel
        </Link>
      </div>
    </form>
  );
}
