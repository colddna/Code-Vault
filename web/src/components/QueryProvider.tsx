"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSession } from "@/lib/session";

/**
 * TanStack Query: one QueryClient holds all data from the API (topics, entries,
 * search, weather, picture), keyed by query key.
 * When the person changes (log in, log out, guest), the cache is emptied, so nobody
 * ever sees the previous person's data. (A 401 logs out in apiFetch, which lands here too.)
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  // One client per browser tab, created once.
  const [client] = useState(() => new QueryClient());
  const { session } = useSession();
  const who = session.mode === "user" ? `user:${session.user.id}` : session.mode;

  // Only on a change of person: never on the first render, so the first queries aren't thrown away.
  const previous = useRef(who);
  useEffect(() => {
    if (previous.current === who) return;
    previous.current = who;
    client.clear();
  }, [who, client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
