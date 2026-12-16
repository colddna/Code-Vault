"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
  // The phone drawer is open only for the session that opened it. This frame stays mounted
  // across logout and login, so a plain true/false would leave the drawer covering the page
  // for whoever logs in next (on phones, Log out is inside the drawer, so it's always open then).
  const sessionKey = session.mode === "user" ? `user:${session.user.id}:${session.token}` : session.mode;
  const [panelOpenFor, setPanelOpenFor] = useState<string | null>(null);
  const panelOpen = panelOpenFor === sessionKey;
  const setPanelOpen = (open: boolean) => setPanelOpenFor(open ? sessionKey : null);

  // When the drawer closes, the keyboard focus goes back to the button that opened it,
  // unless it has already moved somewhere else on the page.
  const menuButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !panelOpen) {
      const focused = document.activeElement;
      if (!focused || focused === document.body || focused.closest("aside")) menuButton.current?.focus();
    }
    wasOpen.current = panelOpen;
  }, [panelOpen]);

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
      {/* The first thing Tab reaches: jumps past the sidebar's search and topics. */}
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <KnowledgePanel open={panelOpen} onClose={() => setPanelOpen(false)} />
      {panelOpen && <div className={styles.backdrop} onClick={() => setPanelOpen(false)} aria-hidden="true" />}

      {/* While the phone drawer is open, the page behind it can't be reached with Tab. */}
      <div className={styles.content} inert={panelOpen}>
        {/* Small screens only: opens the sidebar. */}
        <div className={styles.mobileBar}>
          <button ref={menuButton} className="btn btn-small" onClick={() => setPanelOpen(true)} aria-expanded={panelOpen}>
            <span aria-hidden="true">☰</span> Topics &amp; search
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

        <main id="main" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
