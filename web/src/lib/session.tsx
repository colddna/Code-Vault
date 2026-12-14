"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { User } from "@code-vault/shared";

/**
 * Who is using the site:
 * - loading: not read from the browser yet (first render)
 * - out:     nobody; sent to /login
 * - guest:   browsing the showcase vault, read-only
 * - user:    logged in with a token; can add, edit and delete
 */
export type Session =
  | { mode: "loading" }
  | { mode: "out" }
  | { mode: "guest" }
  | { mode: "user"; token: string; user: User };

type SessionContextValue = {
  session: Session;
  canEdit: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  continueAsGuest: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const notBuilt = () => {
  throw new Error("Login is not built yet");
};

/**
 * SHELL. The login step fills this in: the session kept in localStorage
 * ("codevault.session" = { token, user }), read with useSyncExternalStore, and
 * login / signup / logout calling POST /api/auth/*.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const value: SessionContextValue = {
    session: { mode: "out" },
    canEdit: false,
    login: async () => notBuilt(),
    signup: async () => notBuilt(),
    logout: () => {},
    continueAsGuest: () => {},
  };
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
