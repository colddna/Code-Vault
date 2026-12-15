"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";

/**
 * Wraps pages only logged-in users may use (new entry, edit entry). A guest who opens one
 * directly is sent to /login, like a logged-out visitor (AppShell sends those there before
 * they get here). Nothing of the page is shown on the way. The login page links to sign up.
 * The API refuses guests anyway; this just keeps them off a form they can't save.
 */
export function RequireUser({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const router = useRouter();
  const isGuest = session.mode === "guest";

  useEffect(() => {
    if (isGuest) router.replace("/login");
  }, [isGuest, router]);

  return session.mode === "user" ? <>{children}</> : null;
}
