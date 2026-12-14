"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSession } from "@/lib/session";

/**
 * The login and sign-up form, plus "Continue as guest".
 * Coming: checked with the shared zod schemas; useSession().login / signup /
 * continueAsGuest → POST /api/auth/*; the "Your session expired" notice.
 */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { login, signup, continueAsGuest } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") await signup(name, email, password);
      else await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="shell" onSubmit={onSubmit}>
      <h1>{mode === "signup" ? "Sign up" : "Log in"}</h1>
      <code>components/auth/AuthForm.tsx</code>
      {mode === "signup" && (
        <p><label>Name <input value={name} onChange={(e) => setName(e.target.value)} /></label></p>
      )}
      <p><label>Email <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label></p>
      <p><label>Password <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label></p>
      {error && <p role="alert">{error}</p>}
      <p>
        <button type="submit" disabled={busy}>{mode === "signup" ? "Create account" : "Log in"}</button>{" "}
        <button type="button" onClick={continueAsGuest}>Continue as guest</button>
      </p>
      <p>
        {mode === "signup" ? (
          <>Already have an account? <Link href="/login">Log in</Link></>
        ) : (
          <>New here? <Link href="/signup">Create an account</Link></>
        )}
        {/* SHELL ONLY: a way back while the login redirects aren't built. Removed in the login step. */}
        {" · "}<Link href="/">Library</Link>
      </p>
    </form>
  );
}
