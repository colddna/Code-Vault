"use client";

/** Small screens only: opens the sidebar. */
export function MobileBar({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="shell">
      <button type="button" onClick={onOpen}>☰ Topics &amp; search</button>{" "}
      <code>components/MobileBar.tsx</code>
    </div>
  );
}
