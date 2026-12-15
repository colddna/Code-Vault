"use client";

import { useEffect, useRef } from "react";
import styles from "./ui.module.css";

type Props = {
  /** Whether the window is showing. */
  open: boolean;
  /** The one line it asks, e.g. "Delete this entry?". */
  title: string;
  /** The red button, e.g. "Yes, delete entry". */
  confirmLabel: string;
  /** While deleting: the buttons wait, and Esc or clicking outside don't close it. */
  busy: boolean;
  /** Why the last try failed, shown in the window. */
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * The confirmation window for every delete (entry, topic, account): one centered line, then
 * Cancel and a red "Yes, delete …". Cancel starts highlighted, so Enter cancels: deleting always
 * takes a deliberate click (or Tab to the red button). Cancel, Esc or a click outside the window
 * closes it without deleting.
 */
export function ConfirmDelete({ open, title, confirmLabel, busy, error, onConfirm, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) {
      d.close();
      // The browser gives the focus back to the Delete button that opened the window, which
      // leaves it highlighted; let go of it instead.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={styles.confirm}
      aria-labelledby="confirm-delete-title"
      // Esc: closes it, except while deleting.
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      // A click on the dimmed area (the dialog itself, not what's inside it) closes it.
      onClick={(e) => e.target === dialog.current && !busy && onClose()}
    >
      <h2 id="confirm-delete-title" className={styles.confirmTitle}>
        {title}
      </h2>
      {error && (
        <p className={styles.confirmError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.confirmButtons}>
        <button type="button" className="btn" onClick={onClose} disabled={busy} autoFocus>
          Cancel
        </button>
        <button type="button" className={`btn ${styles.confirmDanger}`} onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
