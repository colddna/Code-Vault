import { z } from 'zod';

/** A MongoDB id: 24 hexadecimal characters. */
export const objectId = (message: string) => z.string().regex(/^[a-f\d]{24}$/i, message);

/** Today's date as YYYY-MM-DD, in the user's own time zone. */
export function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
