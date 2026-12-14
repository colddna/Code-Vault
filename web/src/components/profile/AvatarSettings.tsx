"use client";

import { Avatar } from "./Avatar";

/**
 * The Profile picture section of Settings (users only).
 * Coming: crop to 256×256 in a canvas, then useUploadAvatar() · useRemoveAvatar()
 */
export function AvatarSettings({ name }: { name: string }) {
  return (
    <div className="shell">
      <strong>AvatarSettings</strong> <code>components/profile/AvatarSettings.tsx</code>
      <p><Avatar name={name} size={88} /></p>
    </div>
  );
}
