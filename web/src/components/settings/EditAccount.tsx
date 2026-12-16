"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LIMITS, passwordChangeSchema, profileUpdateSchema, type User } from "@code-vault/shared";
import { useSession } from "@/lib/session";
import { fieldErrors, focusFirstError, type FieldErrors } from "@/lib/fieldErrors";
import { DeleteAccount } from "./DeleteAccount";
import styles from "@/app/settings/settings.module.css";

type Values = { name: string; currentPassword: string; newPassword: string };

/**
 * The Account section of Settings (logged-in users only). Shows the name and email, and an
 * "Edit account" button that opens a form to change the name and, optionally, the password.
 * Deleting the account lives at the bottom of the same form, so everything about the account
 * is in one place. The email can't be changed: it's what you log in with.
 */
export function EditAccount({ user }: { user: User }) {
  const { updateName, changePassword } = useSession();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Values>({ name: user.name, currentPassword: "", newPassword: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState("");
  const editButton = useRef<HTMLButtonElement>(null);
  const backFromForm = useRef(false);

  // After Save or Cancel, put the focus back on "Edit account". That also scrolls the
  // "Name saved" message into view: the form was taller, so the page may be scrolled past it.
  useEffect(() => {
    if (!editing && backFromForm.current) {
      backFromForm.current = false;
      editButton.current?.focus();
      editButton.current?.scrollIntoView({ block: "center" });
    }
  }, [editing]);

  function close() {
    backFromForm.current = true;
    setEditing(false);
  }

  const set = (field: keyof Values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => (errs[field] ? { ...errs, [field]: undefined } : errs));
    setFormError("");
  };

  const fieldProps = (name: keyof Values) => ({
    name,
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `account-${name}-error` : undefined,
  });
  const errorUnder = (name: keyof Values) =>
    errors[name] && (
      <span id={`account-${name}-error`} className={styles.fieldError}>
        {errors[name]}
      </span>
    );

  function open() {
    setValues({ name: user.name, currentPassword: "", newPassword: "" });
    setErrors({});
    setFormError("");
    setDone("");
    setEditing(true);
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // The password is only changed when either password field has something in it.
    const wantsPassword = values.currentPassword !== "" || values.newPassword !== "";
    const nameCheck = profileUpdateSchema.safeParse({ name: values.name });
    const passwordCheck = wantsPassword
      ? passwordChangeSchema.safeParse({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      : null;
    const errs: FieldErrors = {
      ...(nameCheck.success ? {} : fieldErrors(nameCheck.error, values)),
      ...(passwordCheck && !passwordCheck.success ? fieldErrors(passwordCheck.error, values) : {}),
    };
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      focusFirstError(form, errs);
      return;
    }

    const nameChanged = nameCheck.success && nameCheck.data.name !== user.name;
    if (!nameChanged && !wantsPassword) {
      close();
      return;
    }

    setSaving(true);
    setFormError("");
    const saved: string[] = [];
    try {
      if (nameChanged) {
        await updateName(values.name);
        saved.push("Name saved.");
      }
      if (wantsPassword) {
        await changePassword(values.currentPassword, values.newPassword);
        saved.push("Password changed: any other devices were logged out.");
      }
      setDone(saved.join(" "));
      close();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      // The one server answer that belongs to a field: show it there.
      if (message === "Current password is incorrect") {
        const fieldErr = { currentPassword: message };
        setErrors(fieldErr);
        focusFirstError(form, fieldErr);
      } else {
        setFormError(message);
      }
      // If the name went through before the password failed, say so rather than hide it.
      if (saved.length > 0) setDone(saved.join(" "));
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <>
        <dl className={styles.details}>
          <dt>Name</dt>
          <dd>{user.name}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </dl>
        {done && (
          <p className={styles.success} role="status">
            {done}
          </p>
        )}
        <button ref={editButton} type="button" className={`btn ${styles.editButton}`} onClick={open}>
          Edit account
        </button>
      </>
    );
  }

  return (
    <>
      <form className={styles.accountForm} onSubmit={save} noValidate>
        <label>
          Name
          <input
            {...fieldProps("name")}
            value={values.name}
            onChange={set("name")}
            autoComplete="name"
            maxLength={LIMITS.user.nameMax}
          />
          {errorUnder("name")}
        </label>

        <div className={styles.readOnly}>
          <span>Email</span>
          <span>{user.email}</span>
          <span className={styles.hint}>Your email is how you log in, so it can&apos;t be changed.</span>
        </div>

        <fieldset className={styles.passwordFields}>
          <legend>Change password</legend>
          <p className={styles.hint}>Leave both empty to keep your current password.</p>
          <label>
            Current password
            <input
              {...fieldProps("currentPassword")}
              type="password"
              value={values.currentPassword}
              onChange={set("currentPassword")}
              autoComplete="current-password"
            />
            {errorUnder("currentPassword")}
          </label>
          <label>
            New password
            <input
              {...fieldProps("newPassword")}
              type="password"
              value={values.newPassword}
              onChange={set("newPassword")}
              autoComplete="new-password"
            />
            {errorUnder("newPassword") || (
              <span className={styles.hint}>
                {LIMITS.user.passwordMin} to {LIMITS.user.passwordMaxBytes} characters. Changing it logs out your
                other devices.
              </span>
            )}
          </label>
        </fieldset>

        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
        {done && (
          <p className={styles.success} role="status">
            {done}
          </p>
        )}

        <div className={styles.formButtons}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
          <button type="button" className="btn" onClick={close} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>

      <section className={styles.dangerZone} aria-labelledby="delete-heading">
        <h3 id="delete-heading" className={styles.dangerTitle}>
          Delete account
        </h3>
        <DeleteAccount />
      </section>
    </>
  );
}
