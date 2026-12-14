"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LIMITS, loginSchema, signupSchema } from "@code-vault/shared";
import { useSession } from "@/lib/session";
import { clearNotice, peekNotice } from "@/lib/sessionStore";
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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // A one-time message left before we were sent here, like "Your session expired". Shown once.
  // AppShell only shows this form in the browser (never on the server), so sessionStorage exists.
  const [notice] = useState(peekNotice);
  useEffect(clearNotice, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const checked = isSignup
      ? signupSchema.safeParse({ name, email, password })
      : loginSchema.safeParse({ email, password });
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? "Please check the form");
      return;
    }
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={LIMITS.user.nameMax}
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            maxLength={LIMITS.user.emailMax}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignup ? "new-password" : "current-password"}
          />
          {isSignup && (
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
