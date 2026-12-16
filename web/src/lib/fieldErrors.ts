/** The part of a failed zod check this needs (the website doesn't depend on zod directly). */
type CheckError = { issues: readonly { path: readonly PropertyKey[]; message: string }[] };

/** One message per field, keyed by the field's name: what each form shows under that field. */
export type FieldErrors = Partial<Record<string, string>>;

/**
 * Turns a failed zod check into one message per field (the first problem for each), in the
 * order the fields failed. `requiredLabels` gives a field its own "Name is required" message
 * when it was left empty, instead of a message written for the whole form.
 */
export function fieldErrors(
  error: CheckError,
  values: Record<string, unknown>,
  requiredLabels: Record<string, string> = {},
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    if (!field || errors[field]) continue;
    const empty = typeof values[field] === "string" && (values[field] as string).trim() === "";
    errors[field] = empty && requiredLabels[field] ? `${requiredLabels[field]} is required` : issue.message;
  }
  return errors;
}

/**
 * Moves the cursor to the first field with a problem, top to bottom as the form shows them,
 * which also scrolls it into view.
 */
export function focusFirstError(form: HTMLFormElement, errors: FieldErrors) {
  const first = Array.from(form.elements).find(
    (el): el is HTMLElement => el instanceof HTMLElement && !!errors[el.getAttribute("name") ?? ""],
  );
  first?.focus();
}
