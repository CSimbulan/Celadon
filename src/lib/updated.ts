// "Updated 3 days ago (Dec 1, 2026, 4:12 PM)": the hover text on the Accounts tab's count cells.

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 minutes ago", "yesterday", "3 months ago"… (a time ahead of `now` is "just now"). */
export function timeAgo(then: Date, now: Date): string {
  const ms = now.getTime() - then.getTime();
  if (ms < MINUTE) return "just now";
  if (ms < HOUR) return relative.format(-Math.floor(ms / MINUTE), "minute");
  if (ms < DAY) return relative.format(-Math.floor(ms / HOUR), "hour");
  const days = Math.floor(ms / DAY);
  if (days < 30) return relative.format(-days, "day");
  if (days < 365) return relative.format(-Math.floor(days / 30), "month");
  return relative.format(-Math.floor(days / 365), "year");
}

/** When a count last changed, for its tooltip; `iso` is null if it never has. */
export function describeUpdated(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "Not updated yet";
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "Not updated yet";
  return `Updated ${timeAgo(then, now)} (${dateTime.format(then)})`;
}
