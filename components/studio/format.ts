// Time labels. Formatted in UTC so the server and the browser print the same text,
// until we know the user's time zone.

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const monthYear = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Oct 2026" */
export function formatMonth(date: Date) {
  return monthYear.format(date);
}

/** "Oct 27, 2027" */
export function formatDay(date: Date) {
  return fullDay.format(date);
}

/** The next time the monthly generations start again: "Jan 1". They reset on the 1st, UTC. */
export function formatReset(now: Date) {
  return day.format(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)));
}

/** "10:24" */
export function formatClock(date: Date) {
  return clock.format(date);
}

/** "10:24" when it's the same UTC day as now, otherwise "Oct 26". */
export function formatListTime(date: Date, now: Date) {
  return date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10) ? clock.format(date) : day.format(date);
}
