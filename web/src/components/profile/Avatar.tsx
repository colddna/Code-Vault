"use client";

import { useAvatar } from "@/lib/avatar";
import styles from "./Avatar.module.css";

/** Your picture in a circle, or your first initial when you haven't added one (and for guests). */
export function Avatar({ name, size }: { name: string; size: number }) {
  const { data: src } = useAvatar();
  return (
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {src ? (
        // A data: URL made from the API's answer: next/image can't optimize it, so a plain img is right here.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={size} height={size} />
      ) : (
        name.trim().charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}
