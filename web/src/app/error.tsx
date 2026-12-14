"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";

// Something broke while showing a page.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="shell" role="alert">
      <h1>Something went wrong</h1>
      <code>app/error.tsx</code>
      <p>
        <button type="button" onClick={() => retry()}>Try again</button>
      </p>
    </section>
  );
}
