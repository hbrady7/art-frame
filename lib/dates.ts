/**
 * All date logic works on calendar-date strings ("YYYY-MM-DD") in
 * America/Chicago. Arithmetic happens on UTC-midnight timestamps of those
 * calendar dates, which makes it immune to DST: Chicago's clock changes never
 * alter the sequence of calendar dates, only the length of two days a year.
 */

export const LAUNCH_EPOCH = "2026-07-04";
export const TIMEZONE = "America/Chicago";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The current calendar date in Chicago, as "YYYY-MM-DD". */
export function todayChicago(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** True for a well-formed, actually-existing calendar date string. */
export function isValidDateString(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function utcMidnight(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Whole days between the launch epoch and the given calendar date.
 * Day 0 is the epoch itself; dates before the epoch are negative.
 */
export function dayIndexFor(date: string, epoch: string = LAUNCH_EPOCH): number {
  return Math.round((utcMidnight(date) - utcMidnight(epoch)) / 86_400_000);
}
