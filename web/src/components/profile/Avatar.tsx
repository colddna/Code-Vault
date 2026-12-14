"use client";

/**
 * Your picture in a circle, or your first initial when you haven't added one.
 * Coming: useAvatar() → GET /api/profile/avatar → Blob → object URL
 */
export function Avatar({ name, size }: { name: string; size: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: size,
        height: size,
        borderRadius: "50%",
        background: "var(--line)",
        fontSize: size * 0.45,
        verticalAlign: "middle",
      }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
