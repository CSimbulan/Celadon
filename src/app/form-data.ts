// Helpers shared by the server actions behind forms (auth-actions.ts, feedback-actions.ts).

export type FormState = {
  error?: string;
  message?: string;
  /**
   * What was typed in the form's text fields (never passwords). React clears a form after its
   * action runs, so the fields refill from these after an error.
   */
  values?: Record<string, string>;
} | null;

/** A text field's value, or "" when it's missing. */
export const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/** The form's non-password text fields, to refill it after an error. */
export const kept = (formData: FormData, names: string[]) =>
  Object.fromEntries(names.map((name) => [name, field(formData, name)]));
