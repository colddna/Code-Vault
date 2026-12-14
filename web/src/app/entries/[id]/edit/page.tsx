"use client";

import { useParams } from "next/navigation";
import { RequireUser } from "@/components/ui/RequireUser";
import { EditEntry } from "@/components/entries/EditEntry";

// Edit an entry (users only).
export default function EditEntryPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireUser>
      <EditEntry id={id} />
    </RequireUser>
  );
}
