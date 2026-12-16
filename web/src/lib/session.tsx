"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { User } from "@code-vault/shared";
import { apiFetch } from "./api";
import { getServerSession, getSession, leaveNotice, saveSession, subscribe, type Session } from "./sessionStore";

export type { Session };

type SessionContextValue = {
  session: Session;
  /** Only a logged-in user can add, edit and delete. Guests only read. */
  canEdit: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  /** Deletes the account and everything in it on the server, then logs out. Throws if the server refuses. */
  deleteAccount: () => Promise<void>;
  /** Changes the account's name. Throws with the API's message if it refuses. */
  updateName: (name: string) => Promise<void>;
  /**
   * Changes the password. The API logs out every other device and sends this one a new token,
   * which is saved here so this browser stays logged in. Throws with the API's message if it refuses.
   */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  continueAsGuest: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const LOADING: Session = { mode: "loading" };

type AuthResponse = { token: string; user: User };

export function SessionProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSession, getServerSession);

  const login = useCallback(async (email: string, password: string) => {
    const { token, user } = await apiFetch<AuthResponse>("/api/auth/login", { method: "POST", body: { email, password } });
    saveSession({ mode: "user", token, user });
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const { token, user } = await apiFetch<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: { name, email, password },
    });
    saveSession({ mode: "user", token, user });
  }, []);

  // Ends the session on the server too, so a copied token stops working, not just this
  // browser's copy. The browser is cleared right away; the request finishes in the background,
  // and if it fails (offline, token already expired) nothing changes for the user.
  const logout = useCallback(() => {
    const current = getSession();
    if (current.mode === "user") {
      apiFetch("/api/auth/logout", { method: "POST", token: current.token }).catch(() => {});
    }
    saveSession({ mode: "out" });
  }, []);

  // The server deletes the account, its topics and entries, and refuses its tokens from then on.
  // Only after it says so is the browser logged out, with a message waiting on the login page.
  const deleteAccount = useCallback(async () => {
    const current = getSession();
    if (current.mode !== "user") return;
    await apiFetch("/api/profile", { method: "DELETE", token: current.token });
    leaveNotice("Your account and everything in it were deleted.");
    saveSession({ mode: "out" });
  }, []);

  const updateName = useCallback(async (name: string) => {
    const current = getSession();
    if (current.mode !== "user") return;
    const { user } = await apiFetch<{ user: User }>("/api/profile", { method: "PUT", body: { name }, token: current.token });
    saveSession({ ...current, user });
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const current = getSession();
    if (current.mode !== "user") return;
    const { token, user } = await apiFetch<AuthResponse>("/api/profile/password", {
      method: "PUT",
      body: { currentPassword, newPassword },
      token: current.token,
    });
    saveSession({ mode: "user", token, user });
  }, []);

  const continueAsGuest = useCallback(() => saveSession({ mode: "guest" }), []);

  const value = useMemo(
    () => ({
      session,
      canEdit: session.mode === "user",
      login,
      signup,
      logout,
      deleteAccount,
      updateName,
      changePassword,
      continueAsGuest,
    }),
    [session, login, signup, logout, deleteAccount, updateName, changePassword, continueAsGuest],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

const noSubscription = () => () => {};

/**
 * The session, as this component may show it. While a component hydrates (its first render in
 * the browser, matching the HTML the server sent), it sees "loading", like the server did; right
 * after, the real session. Without this, a component inside <Suspense> can hydrate after the
 * provider has already read localStorage, draw different HTML than the server, and be thrown
 * away by React (hydration error #418).
 */
export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  return hydrated ? ctx : { ...ctx, session: LOADING, canEdit: false };
}
