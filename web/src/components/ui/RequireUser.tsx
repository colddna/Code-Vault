"use client";

import type { ReactNode } from "react";

/**
 * Wraps pages only logged-in users may use (new and edit).
 * Coming with the login step: guests are sent to /signup. Until then the page shows,
 * so the shell can be browsed.
 */
export function RequireUser({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
