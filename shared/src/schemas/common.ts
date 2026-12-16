import { z } from 'zod';

/** A MongoDB id: 24 hexadecimal characters. */
export const objectId = (message: string) => z.string().regex(/^[a-f\d]{24}$/i, message);

/**
 * For PUT bodies: after unknown fields are dropped, at least one real field must be left.
 * Otherwise `{}`, a misspelled field or `{ "$set": … }` would get a 200 that saved nothing.
 */
export const NOTHING_TO_UPDATE = 'Send at least one field to change';
export const hasAField = (data: object) => Object.keys(data).length > 0;

/** Today's date as YYYY-MM-DD, in the user's own time zone. */
export function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
