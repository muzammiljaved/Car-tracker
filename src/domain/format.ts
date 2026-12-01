/** Display formatting, kept in one place so every page shows numbers the same way. */
import { parseIsoDate } from './dates';

const milesFormat = new Intl.NumberFormat('en-US');
const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const usdCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC', // dates are stored as UTC midnight; don't shift them
});

/** 27113 -> "27,113 mi" */
export const formatMiles = (miles: number) => `${milesFormat.format(miles)} mi`;

/** 1234.5 -> "$1,234.50", 40 -> "$40", null -> "Not recorded" */
export function formatUsd(amount: number | null): string {
  if (amount === null) return 'Not recorded';
  return Number.isInteger(amount) ? usdWhole.format(amount) : usdCents.format(amount);
}

/** "2026-11-04" -> "Nov 4, 2026" */
export const formatDate = (iso: string) => dateFormat.format(parseIsoDate(iso));

/** {min: 5, max: 10} -> "+5–10 hp"; {min: 0, max: 0} -> "No change"; negatives keep their sign. */
export function formatGain(range: { min: number; max: number }, unit: string): string {
  const fmt = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n))}`;
  const { min, max } = range;
  if (Math.round(min) === 0 && Math.round(max) === 0) return 'No change';
  if (Math.round(min) === Math.round(max)) return `${fmt(min)} ${unit}`;
  if (Math.round(min) === 0 && max > 0) return `up to +${Math.round(max)} ${unit}`;
  if (min >= 0) return `+${Math.round(min)}–${Math.round(max)} ${unit}`;
  return `${fmt(min)} to ${fmt(max)} ${unit}`;
}

/** {min: 500, max: 1200} -> "$500–$1,200" */
export function formatUsdRange(range: { min: number; max: number }): string {
  return range.min === range.max
    ? formatUsd(Math.round(range.min))
    : `${formatUsd(Math.round(range.min))}–${formatUsd(Math.round(range.max))}`;
}
