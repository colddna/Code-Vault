"use client";

import { useState } from "react";

/**
 * "+ Add topic" (users only).
 * Coming: useCreateTopic() → POST /api/topics
 */
export function AddTopic() {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  return (
    <div className="shell">
      <strong>AddTopic</strong> <code>components/sidebar/AddTopic.tsx</code>
      {adding ? (
        <p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Topic name" />{" "}
          <button type="button" onClick={() => setAdding(false)}>Cancel</button>
        </p>
      ) : (
        <p><button type="button" onClick={() => setAdding(true)}>+ Add topic</button></p>
      )}
    </div>
  );
}
