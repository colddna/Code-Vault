"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { KnowledgePanel } from "./sidebar/KnowledgePanel";
import styles from "./AppShell.module.css";

const AUTH_PAGES = ["/login", "/signup"];

/**
 * The frame around every page. It lives in the root layout, so it (and the sidebar)
 * stays mounted while you move between pages: the search text and open topics are kept.
 * - Logged out: every page except /login and /signup sends you to /login.
 * - Logged in: /login and /signup send you to the Library (/).
 * - Guests can open /signup or /login to make an account; everything else is read-only.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const onAuthPage = AUTH_PAGES.includes(pathname);
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    if (session.mode === "out" && !onAuthPage) router.replace("/login");
    if (session.mode === "user" && onAuthPage) router.replace("/");
  }, [session.mode, onAuthPage, router]);

  if (onAuthPage) {
    // Wait until the session is read from the browser, so the form never flashes for a logged-in user.
    const showForm = session.mode === "out" || session.mode === "guest";
    return <main className={styles.authPage}>{showForm ? children : null}</main>;
  }

  // Before the session is read, or on the way to /login: nothing private is ever drawn.
  if (session.mode === "loading" || session.mode === "out") {
    return <div className={styles.splash}>Loading Code Vault…</div>;
  }

  return (
    <div className={styles.shell} data-panel-open={panelOpen}>
      <KnowledgePanel open={panelOpen} onNavigate={() => setPanelOpen(false)} />
      {panelOpen && <div className={styles.backdrop} onClick={() => setPanelOpen(false)} aria-hidden="true" />}

      <div className={styles.content}>
        {/* Small screens only: opens the sidebar. */}
        <div className={styles.mobileBar}>
          <button className="btn btn-small" onClick={() => setPanelOpen(true)} aria-label="Open topics and search">
            ☰ Topics &amp; search
          </button>
          <Link href="/" className={styles.mobileLogo}>
            Code Vault
          </Link>
        </div>

        {session.mode === "guest" && (
          <div className={styles.guestBanner} role="status">
            <span>You&apos;re browsing as a guest. Sign up to build your own vault.</span>
            <Link href="/signup" className="btn btn-primary btn-small">
              Sign up
            </Link>
          </div>
        )}

        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
