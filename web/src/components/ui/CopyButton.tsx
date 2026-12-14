"use client";

import { useEffect, useState } from "react";
import styles from "./ui.module.css";

/** A "Copy" button that says "Copied!" (or "Couldn't copy") for a moment after it's clicked. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" className={styles.copy} onClick={copy} aria-live="polite">
      {state === "copied" ? "Copied!" : state === "failed" ? "Couldn't copy" : label}
    </button>
  );
}
