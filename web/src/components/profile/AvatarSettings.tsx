"use client";

import { useRef, type ChangeEvent } from "react";
import { useAvatar, useAvatarActions } from "@/lib/avatar";
import { Avatar } from "./Avatar";
import styles from "./Avatar.module.css";

/** The Profile picture section of Settings (logged-in users; the page hides it from guests). */
export function AvatarSettings({ name }: { name: string }) {
  const avatar = useAvatar();
  const { upload, remove } = useAvatarActions();
  const input = useRef<HTMLInputElement>(null);
  // While the saved picture is still loading, the buttons wait: we don't know yet if there is one.
  const busy = upload.isPending || remove.isPending || avatar.isPending;
  const hasPicture = Boolean(avatar.data);
  const error = upload.error ?? remove.error;

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still counts as a change
    if (!file) return;
    remove.reset();
    upload.mutate(file);
  }

  return (
    <div className={styles.settings}>
      <Avatar name={name} size={88} />
      <div>
        <div className={styles.buttons}>
          <button type="button" className="btn btn-primary" onClick={() => input.current?.click()} disabled={busy}>
            {upload.isPending ? "Saving…" : hasPicture ? "Change picture" : "Upload picture"}
          </button>
          {hasPicture && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                upload.reset();
                remove.mutate();
              }}
              disabled={busy}
            >
              {remove.isPending ? "Removing…" : "Remove"}
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={onPick}
          className="visually-hidden"
          tabIndex={-1}
          aria-label="Choose a profile picture"
        />
        <p className={styles.hint}>
          PNG, JPEG or WebP, up to 5 MB. It&apos;s cropped to a square, and only you can see it.
        </p>
        {avatar.isPending && (
          <p className={styles.hint} role="status">
            Loading your picture…
          </p>
        )}
        {avatar.isError && (
          <p className={styles.error} role="alert">
            {avatar.error.message}{" "}
            <button type="button" className="btn btn-small" onClick={() => avatar.refetch()}>
              Retry
            </button>
          </p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error.message}
          </p>
        )}
      </div>
    </div>
  );
}
