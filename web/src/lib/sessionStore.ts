// Where the session lives: localStorage, so a login survives reloads and new tabs.
// Plain functions, not React, so apiFetch can end an expired session too.
import type { User } from "@code-vault/shared";

/**
 * Who is using the site:
 * - loading: not read from the browser yet (first render, and on the server)
 * - out:     nobody; sent to /login
 * - guest:   browsing the showcase vault, read-only
 * - user:    logged in with a token; can add, edit and delete
 */
export type Session =
  | { mode: "loading" }
  | { mode: "out" }
  | { mode: "guest" }
  | { mode: "user"; token: string; user: User };

const KEY = "codevault.session";
const NOTICE_KEY = "codevault.notice";

const OUT = { mode: "out" } as const satisfies Session;
const LOADING: Session = { mode: "loading" };

/** When the token stops working (its "exp"), in milliseconds, or null if it can't be read. */
function tokenExpiry(token: string): number | null {
  try {
    const part = token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(part)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Anything unexpected in storage counts as logged out. */
function parse(raw: string | null): Session {
  if (!raw) return OUT;
  try {
    const saved = JSON.parse(raw) as Partial<{ mode: string; token: string; user: User }>;
    if (saved.mode === "guest") return { mode: "guest" };
    if (saved.mode === "user" && typeof saved.token === "string" && saved.user) {
      // An expired token is logged out now, instead of waiting for the API's 401.
      const exp = tokenExpiry(saved.token);
      if (exp !== null && exp < Date.now()) return OUT;
      return { mode: "user", token: saved.token, user: saved.user };
    }
  } catch {}
  return OUT;
}

// useSyncExternalStore needs the same object back until something changes.
let cachedRaw: string | null | undefined;
let cachedSession: Session = OUT;
const listeners = new Set<() => void>();

export function getSession(): Session {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSession = parse(raw);
  }
  return cachedSession;
}

/** On the server there is no localStorage: the page renders as "loading" until the browser takes over. */
export const getServerSession = (): Session => LOADING;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  // Logging in or out in another tab updates this one too.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function saveSession(session: Exclude<Session, { mode: "loading" }>) {
  if (session.mode === "out") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(session));
  listeners.forEach((l) => l());
}

/**
 * The API refused this token (expired, or logged out elsewhere): log out here, and leave a
 * message for the login page. Only if it's still the current token, so an old request
 * finishing late can't log out someone who has since logged in again.
 */
export function expireSession(token: string) {
  const current = getSession();
  if (current.mode !== "user" || current.token !== token) return;
  sessionStorage.setItem(NOTICE_KEY, "Your session expired. Please log in again.");
  saveSession(OUT);
}

/** Leaves a one-time message for the login page (after deleting the account, say). */
export const leaveNotice = (message: string) => sessionStorage.setItem(NOTICE_KEY, message);

/** The one-time message for the login page. Read it with peekNotice, then clearNotice. */
export const peekNotice = (): string | null => sessionStorage.getItem(NOTICE_KEY);
export const clearNotice = () => sessionStorage.removeItem(NOTICE_KEY);
