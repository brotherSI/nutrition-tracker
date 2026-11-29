import type { Period } from "./types";

// Calendar dates as YYYY-MM-DD strings. Arithmetic is done in UTC so time zones
// and daylight saving never shift a day. Safe to import anywhere.

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Rejects dates that match the format but don't exist, such as 2026-02-31.
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function toUtc(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function format(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The first and last day of the week (Monday to Sunday), month or year containing date. */
export function periodRange(period: Period, date: string): { start: string; end: string } {
  const day = toUtc(date);
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth();

  if (period === "week") {
    const sinceMonday = (day.getUTCDay() + 6) % 7;
    const start = new Date(Date.UTC(year, month, day.getUTCDate() - sinceMonday));
    const end = new Date(Date.UTC(year, month, day.getUTCDate() - sinceMonday + 6));
    return { start: format(start), end: format(end) };
  }
  if (period === "month") {
    return { start: format(new Date(Date.UTC(year, month, 1))), end: format(new Date(Date.UTC(year, month + 1, 0))) };
  }
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

/** Number of days from start to end, counting both. */
export function daysBetween(start: string, end: string): number {
  return Math.round((toUtc(end).getTime() - toUtc(start).getTime()) / 86_400_000) + 1;
}

/** Every date from start to end, counting both. */
export function eachDay(start: string, end: string): string[] {
  const first = toUtc(start);
  return Array.from({ length: daysBetween(start, end) }, (_, index) =>
    format(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate() + index))),
  );
}

/** A date in the period `steps` periods before (negative) or after the one containing date. */
export function shiftPeriod(period: Period, date: string, steps: number): string {
  const day = toUtc(date);
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth();
  if (period === "week") return format(new Date(Date.UTC(year, month, day.getUTCDate() + steps * 7)));
  if (period === "month") return format(new Date(Date.UTC(year, month + steps, 1)));
  return `${year + steps}-01-01`;
}

/** Today in the browser's time zone. Client code decides what "today" is. */
export function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Formats a YYYY-MM-DD date in the browser's locale, without time-zone shifts. */
export function displayDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return toUtc(date).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
}
