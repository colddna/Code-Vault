"use client";

import { useEffect, useState } from "react";

/**
 * The value, but only once it has stopped changing for `ms` (so typing "express" is one search, not seven).
 * `initial` is what it holds before the first pause: by default the value itself; the search box
 * passes "" so even its first letter waits instead of being searched straight away.
 */
export function useDebouncedValue<T>(value: T, ms: number, initial: T = value): T {
  const [settled, setSettled] = useState(initial);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
