// The honeypot on Create Account and Send Feedback: a field people never see that bots tend to
// fill in. Report-only for now: a filled one is logged and noted (on the user for Create Account,
// in the email for Send Feedback), never refused.

/** The hidden field's name: one a form-filling bot expects to fill. */
export const HONEYPOT_FIELD = "website";

/** Whether the form's honeypot came back with anything in it. */
export const honeypotFilled = (value: FormDataEntryValue | null | undefined): boolean =>
  typeof value === "string" && value.trim() !== "";
