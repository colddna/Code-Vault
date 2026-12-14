"use client";

import { useEffect, useState } from "react";

/**
 * A number that changes each time you leave the page, to use as a React `key` so the page's
 * form starts blank on your next visit.
 *
 * Why: with cacheComponents, Next keeps a page you leave in the document, hidden (React's
 * <Activity>), with all its state. Good for most pages; wrong for a form, where coming back to
 * "New entry" would show what you typed for the last one. Hiding a page runs its effects'
 * cleanup, so that is where the number changes.
 */
export function useFreshEachVisit(): number {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return visit;
}
