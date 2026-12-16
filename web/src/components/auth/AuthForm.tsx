"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LIMITS, loginSchema, signupSchema } from "@code-vault/shared";
import { useSession } from "@/lib/session";
import { clearNotice, peekNotice } from "@/lib/sessionStore";
import { fieldErrors, focusFirstError, type FieldErrors } from "@/lib/fieldErrors";
import styles from "./AuthForm.module.css";

/**
 * The login and sign-up form, plus "Continue as guest".
 * Checked with the same zod schemas the API uses, so the messages match the server's.
 * On success, a new or returning user lands on the Library (/).
 */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { login, signup, continueAsGuest } = useSession();
  const router = useRouter();
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // A problem with one field shows under that field; the server's answer (like a wrong
  // password) shows above the button. Both clear as soon as the person edits the form.
  const [fieldErrs, setFieldErrs] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const edit = (field: "name" | "email" | "password", setValue: (value: string) => void) =>
    (e: { target: { value: string } }) => {
      setValue(e.target.value);
      setError("");
      setFieldErrs((errs) => (errs[field] ? { ...errs, [field]: undefined } : errs));
    };

  // The error under a field, plus the attributes that tie it to the input for screen readers.
  const errorFor = (field: string) => ({
    input: { name: field, "aria-invalid": !!fieldErrs[field], "aria-describedby": fieldErrs[field] ? `${field}-error` : undefined },
    message: fieldErrs[field] && (
      <span id={`${field}-error`} className={styles.fieldError}>
        {fieldErrs[field]}
      </span>
    ),
  });
  // A one-time message left before we were sent here, like "Your session expired". Shown once.
  // AppShell only shows this form in the browser (never on the server), so sessionStorage exists.
  const [notice] = useState(peekNotice);
  useEffect(clearNotice, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const values = isSignup ? { name, email, password } : { email, password };
    const checked = isSignup ? signupSchema.safeParse(values) : loginSchema.safeParse(values);
    if (!checked.success) {
      const errs = fieldErrors(checked.error, values, { name: "Name", email: "Email", password: "Password" });
      setFieldErrs(errs);
      focusFirstError(e.currentTarget, errs);
      return;
    }
    setFieldErrs({});
    setBusy(true);
    try {
      if (isSignup) await signup(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  function guest() {
    continueAsGuest();
    router.replace("/");
  }

  return (
    <div className={styles.card}>
      <div className={styles.brand}>
        <span className={styles.mark}>{"</>"}</span>
        <span>CODE VAULT</span>
      </div>
      <h1>{isSignup ? "Create your vault" : "Welcome back"}</h1>
      <p className={styles.lead}>
        {isSignup
          ? "Save the code you learned and the prompts that got you there."
          : "Log in to add, edit and search your entries."}
      </p>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      <form onSubmit={onSubmit} className={styles.form} noValidate>
        {isSignup && (
          <label>
            Name
            <input
              {...errorFor("name").input}
              value={name}
              onChange={edit("name", setName)}
              autoComplete="name"
              maxLength={LIMITS.user.nameMax}
            />
            {errorFor("name").message}
          </label>
        )}
        <label>
          Email
          <input
            {...errorFor("email").input}
            type="email"
            value={email}
            onChange={edit("email", setEmail)}
            autoComplete="email"
            maxLength={LIMITS.user.emailMax}
          />
          {errorFor("email").message}
        </label>
        <label>
          Password
          <input
            {...errorFor("password").input}
            type="password"
            value={password}
            onChange={edit("password", setPassword)}
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
          {errorFor("password").message}
          {isSignup && !fieldErrs.password && (
            <span className={styles.hint}>
              {LIMITS.user.passwordMin} to {LIMITS.user.passwordMaxBytes} characters
            </span>
          )}
        </label>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
        </button>
      </form>

      <div className={styles.divider}>
        <span>or</span>
      </div>

      <button type="button" className="btn" onClick={guest}>
        Continue as guest
      </button>
      <p className={styles.guestNote}>Guests can browse and search the showcase vault, but can&apos;t add entries.</p>

      <p className={styles.switch}>
        {isSignup ? (
          <>
            Already have an account? <Link href="/login">Log in</Link>
          </>
        ) : (
          <>
            New here? <Link href="/signup">Create an account</Link>
          </>
        )}
      </p>
    </div>
  );
}
