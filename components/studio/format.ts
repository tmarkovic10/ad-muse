// Time labels. Formatted in UTC so the server and the browser print the same text,
// until we know the user's time zone.

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "10:24" */
export function formatClock(date: Date) {
  return clock.format(date);
}

/** "10:24" when it's the same UTC day as now, otherwise "Oct 26". */
export function formatListTime(date: Date, now: Date) {
  return date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10) ? clock.format(date) : day.format(date);
}
