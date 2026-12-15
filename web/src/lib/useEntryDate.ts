"use client";

import { useEffect, useState } from "react";
import { today } from "@code-vault/shared";
import { formatDate } from "./formatDate";
import { useVaultAccess } from "./vault";

/** Milliseconds until just after the next midnight on this computer. */
function untilMidnight(): number {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return next.getTime() - now.getTime();
}

/**
 * Today's date on this computer ("2026-12-14"), which changes by itself at midnight.
 * Also checked again when the tab comes back into view, since a sleeping laptop can miss the timer.
 */
function useLocalToday(): string {
  const [day, setDay] = useState(today);
  useEffect(() => {
    let timer = setTimeout(function tick() {
      setDay(today());
      timer = setTimeout(tick, untilMidnight());
    }, untilMidnight());
    const recheck = () => setDay(today());
    document.addEventListener("visibilitychange", recheck);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, []);
  return day;
}

/**
 * The date to show on an entry. A logged-in user sees the entry's own date. A guest is looking at
 * the showcase, a sample vault, so every entry shows the visitor's own today: the same day as their
 * computer's calendar wherever they are, never a day ahead or behind.
 * Returns both the "YYYY-MM-DD" (for <time dateTime>) and the words ("Dec 14, 2026").
 */
export function useEntryDate(): (entryDate: string) => { iso: string; text: string } {
  const { canEdit } = useVaultAccess();
  const localToday = useLocalToday();
  return (entryDate) => {
    const iso = canEdit ? entryDate.slice(0, 10) : localToday;
    return { iso, text: formatDate(iso) };
  };
}
