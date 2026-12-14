import { Suspense } from "react";
import { RequireUser } from "@/components/ui/RequireUser";
import { NewEntry } from "@/components/entries/NewEntry";
import { StatusBox } from "@/components/ui/StatusBox";
import styles from "../../page.module.css";

// New entry (users only). Suspense because NewEntry reads ?topic= from the URL.
export default function NewEntryPage() {
  return (
    <RequireUser>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>New entry</p>
          <h1 className={styles.title}>Save something you learned</h1>
        </div>
      </header>
      <Suspense fallback={<StatusBox kind="loading">Loading…</StatusBox>}>
        <NewEntry />
      </Suspense>
    </RequireUser>
  );
}
