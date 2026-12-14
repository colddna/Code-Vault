import type { z } from 'zod';

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Checks a request body against one of the shared zod schemas. On failure, gives the first
 * problem's message (the messages are written for people, see docs/api-design.md).
 * A missing body counts as an empty one, so every field gets its "required" message.
 */
export function validate<S extends z.ZodType>(schema: S, body: unknown): Result<z.infer<S>> {
  const result = schema.safeParse(body ?? {});
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, error: result.error.issues[0]?.message ?? 'Invalid request' };
}
