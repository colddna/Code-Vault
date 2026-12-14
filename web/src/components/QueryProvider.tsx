"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * TanStack Query: one QueryClient holds all data from the API (topics, entries,
 * search, weather, picture), keyed by query key.
 * Coming with the login step: any 401 → logout() + /login, and queryClient.clear()
 * on logout, so no one sees the previous user's cached data.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  // One client per browser tab, created once.
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
