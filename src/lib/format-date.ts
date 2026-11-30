/**
 * A short date in the viewer's locale and time zone: "Nov 30" this year, "Nov 30, 2025" before.
 * `now` is for tests.
 */
export function formatShortDate(value: string | Date, now = new Date(), locale?: string): string {
  const date = new Date(value);
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}
