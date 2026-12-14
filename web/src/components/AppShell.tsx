"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { KnowledgePanel } from "./sidebar/KnowledgePanel";
import { MobileBar } from "./MobileBar";
import { GuestBanner } from "./GuestBanner";
import styles from "./AppShell.module.css";

const AUTH_PAGES = ["/login", "/signup"];

/**
 * The frame around every page. It lives in the root layout, so it (and the sidebar)
 * stays mounted while you move between pages.
 * Chooses a branch: auth pages, the splash while loading, or the signed-in app.
 * Coming with the login step: redirects (out → /login, a user on /login or /signup → /)
 * and the splash for mode "loading".
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [panelOpen, setPanelOpen] = useState(false);

  if (AUTH_PAGES.includes(pathname)) {
    return <main className={styles.authPage}>{children}</main>;
  }

  return (
    <div className={styles.shell} data-panel-open={panelOpen}>
      <KnowledgePanel open={panelOpen} onNavigate={() => setPanelOpen(false)} />
      <div>
        <MobileBar onOpen={() => setPanelOpen(true)} />
        <GuestBanner />
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
