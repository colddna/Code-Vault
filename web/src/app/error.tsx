"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { StatusBox } from "@/components/ui/StatusBox";

// Something broke while showing a page.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusBox kind="error" onRetry={() => retry()}>
      Something went wrong showing this page.
    </StatusBox>
  );
}
