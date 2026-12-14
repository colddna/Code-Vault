"use client";

// The profile picture: loading it, and the upload and remove buttons in Settings.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch, apiFetchBlob } from "./api";
import { useSession } from "./session";

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];
const MAX_PICK_BYTES = 5 * 1024 * 1024; // the file you pick; what's uploaded is much smaller
const SIZE = 256; // stored as a 256×256 square

/** The query key: per account, so one person's picture is never shown to another. */
const avatarKey = (userId: string | undefined) => ["avatar", userId] as const;

function readAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const canvasToBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Crops the picked photo to a centered square and shrinks it to 256×256 before upload, so a
 * 4 MB phone photo becomes about 20–60 KB. Redrawing it also drops the photo's hidden details
 * (camera, GPS location), because only the pixels are kept.
 */
export async function prepareAvatar(file: File): Promise<Blob> {
  if (!ALLOWED.includes(file.type)) throw new Error("Choose a PNG, JPEG or WebP image.");
  if (file.size > MAX_PICK_BYTES) throw new Error("That picture is over 5 MB. Choose a smaller one.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file couldn't be read as an image.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process the picture.");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();

  // WebP is smallest; a browser that can't make WebP gives JPEG instead.
  let blob = await canvasToBlob(canvas, "image/webp");
  if (!blob || blob.type !== "image/webp") blob = await canvasToBlob(canvas, "image/jpeg");
  if (!blob) throw new Error("Your browser couldn't process the picture.");
  return blob;
}

/** My picture as a data: URL, or null when I haven't added one (the API answers 404). Guests have none. */
export function useAvatar() {
  const { session } = useSession();
  const token = session.mode === "user" ? session.token : null;
  const userId = session.mode === "user" ? session.user.id : undefined;
  return useQuery({
    queryKey: avatarKey(userId),
    enabled: token !== null,
    queryFn: async ({ signal }) => {
      try {
        return await readAsDataUrl(await apiFetchBlob("/api/profile/avatar", { token, signal }));
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });
}

/** Upload (prepared to 256×256 first) and remove. Both refresh every place the picture shows. */
export function useAvatarActions() {
  const { session } = useSession();
  const client = useQueryClient();
  const token = session.mode === "user" ? session.token : null;
  const key = avatarKey(session.mode === "user" ? session.user.id : undefined);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const picture = await prepareAvatar(file);
      await apiFetch("/api/profile/avatar", { method: "PUT", body: picture, token });
      return readAsDataUrl(picture);
    },
    // Show the new picture straight away; it's exactly what was saved.
    onSuccess: (dataUrl) => client.setQueryData(key, dataUrl),
  });

  const remove = useMutation({
    mutationFn: () => apiFetch("/api/profile/avatar", { method: "DELETE", token }),
    onSuccess: () => client.setQueryData(key, null),
  });

  return { upload, remove };
}
