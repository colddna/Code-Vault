import { Suspense } from "react";
import { RequireUser } from "@/components/ui/RequireUser";
import { NewEntry } from "@/components/entries/NewEntry";
import { StatusBox } from "@/components/ui/StatusBox";

// New entry (users only). Suspense because NewEntry reads ?topic= from the URL.
export default function NewEntryPage() {
  return (
    <section className="shell">
      <h1>New entry</h1>
      <code>app/entries/new/page.tsx · NewEntryPage</code>
      <RequireUser>
        <Suspense fallback={<StatusBox kind="loading">Loading…</StatusBox>}>
          <NewEntry />
        </Suspense>
      </RequireUser>
    </section>
  );
}
