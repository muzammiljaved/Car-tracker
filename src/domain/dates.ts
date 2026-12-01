/**
 * Small date helpers for "YYYY-MM-DD" strings.
 *
 * Everything runs in UTC so a date never shifts by a day because of the
 * user's time zone (a classic bug with `new Date('2026-11-04')` + local time).
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's date as "YYYY-MM-DD", in the user's local calendar. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "2025-01" -> "2025-01-01" */
export function monthStart(isoMonth: string): string {
  return `${isoMonth}-01`;
}

/**
 * Add calendar months. If the day doesn't exist in the target month it clamps
 * to the last day: Jan 31 + 1 month = Feb 28 (not Mar 3).
 */
export function addMonths(iso: string, months: number): string {
  const date = parseIsoDate(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return toIsoDate(date);
}

export function addDays(iso: string, days: number): string {
  return toIsoDate(new Date(parseIsoDate(iso).getTime() + days * MS_PER_DAY));
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / MS_PER_DAY);
}
