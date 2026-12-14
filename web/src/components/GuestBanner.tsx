"use client";

import Link from "next/link";

/** Shown to guests: "You're browsing as a guest. Sign up to build your own vault." */
export function GuestBanner() {
  return (
    <div className="shell">
      <strong>GuestBanner</strong> <code>components/GuestBanner.tsx</code>
      <p>Shown in guest mode: &quot;You&apos;re browsing as a guest.&quot; <Link href="/signup">Sign up</Link></p>
    </div>
  );
}
