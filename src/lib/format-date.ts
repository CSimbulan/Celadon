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

/**
 * A due date with its hour, in the viewer's time zone: "Aug 8 7:00 PM" this year,
 * "Aug 8, 2027 7:00 PM" in another. `now` is for tests.
 */
export function formatDueDate(value: string | Date, now = new Date(), locale?: string): string {
  const date = new Date(value);
  const time = date
    .toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })
    // Some ICU versions put a narrow no-break space before AM/PM; keep it the same everywhere.
    .replace(/ /g, " ");
  return `${formatShortDate(date, now, locale)} ${time}`;
}
