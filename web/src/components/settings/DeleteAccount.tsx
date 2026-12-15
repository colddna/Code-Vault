"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { ConfirmDelete } from "@/components/ui/ConfirmDelete";
import styles from "@/app/settings/settings.module.css";

/**
 * The Delete account section of Settings (logged-in users only). "Yes, delete my account"
 * deletes everything on the server, logs out and goes to the login page.
 */
export function DeleteAccount() {
  const { deleteAccount } = useSession();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await deleteAccount();
      setAsking(false);
      router.replace("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete your account. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.dangerRow}>
        <p className={styles.dangerText}>Permanently delete your account and everything in it.</p>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            setError("");
            setAsking(true);
          }}
        >
          Delete account
        </button>
      </div>
      <ConfirmDelete
        open={asking}
        title="Delete your account?"
        confirmLabel="Yes, delete my account"
        busy={busy}
        error={error}
        onConfirm={confirm}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
