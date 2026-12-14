"use client";

import { useRef, type ChangeEvent } from "react";
import { useAvatar, useAvatarActions } from "@/lib/avatar";
import { useSession } from "@/lib/session";
import { Avatar } from "./Avatar";

/** The Profile picture section of Settings. Guests see why they can't add one. */
export function AvatarSettings({ name }: { name: string }) {
  const { canEdit } = useSession();
  const avatar = useAvatar();
  const { upload, remove } = useAvatarActions();
  const input = useRef<HTMLInputElement>(null);
  const busy = upload.isPending || remove.isPending;
  const hasPicture = Boolean(avatar.data);
  const error = upload.error ?? remove.error ?? avatar.error;

  function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still counts as a change
    if (!file) return;
    remove.reset();
    upload.mutate(file);
  }

  return (
    <div className="shell">
      <h2>Profile picture</h2>
      <code>components/profile/AvatarSettings.tsx</code>
      <p>
        <Avatar name={name} size={88} />
      </p>
      {canEdit ? (
        <>
          <p>
            <button type="button" onClick={() => input.current?.click()} disabled={busy}>
              {upload.isPending ? "Saving…" : hasPicture ? "Change picture" : "Upload picture"}
            </button>{" "}
            {hasPicture && (
              <button
                type="button"
                onClick={() => {
                  upload.reset();
                  remove.mutate();
                }}
                disabled={busy}
              >
                {remove.isPending ? "Removing…" : "Remove"}
              </button>
            )}
          </p>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={onPick}
            hidden
            aria-label="Choose a profile picture"
          />
          <p>PNG, JPEG or WebP, up to 5 MB. It&apos;s cropped to a square, and only you can see it.</p>
          {error && <p role="alert">{error.message}</p>}
        </>
      ) : (
        <p>Sign up to add your own picture.</p>
      )}
    </div>
  );
}
