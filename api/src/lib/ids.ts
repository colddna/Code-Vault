/** A MongoDB id: exactly 24 hexadecimal characters. Checked before any query that uses one. */
export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);
}
