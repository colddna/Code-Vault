"use client";

import Link from "next/link";

/** Shown to guests only (AppShell decides), at the top of every page. */
export function GuestBanner() {
  return (
    <div className="shell" role="status">
      <p>
        You&apos;re browsing as a guest. Sign up to build your own vault. <Link href="/signup">Sign up</Link>
      </p>
    </div>
  );
}
