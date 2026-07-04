/**
 * The tiny slice of date logic the browser needs. Kept separate from
 * lib/dates.ts only to make the client bundle's surface explicit; the
 * functions are pure and identical in behavior.
 */

export const TIMEZONE = "America/Chicago";

export function chicagoDateNow(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
