import { addDays, daysBetween } from './dates';
import type { MileageReading, ServiceRecord } from './schemas';

export interface OdometerValue {
  mileage: number;
  date: string;
}

/**
 * The car's current mileage: the highest reading from either the mileage log
 * or the service log. Odometers only go up, so the highest number is the
 * newest one, even if entries were logged out of order.
 */
export function getCurrentMileage(
  readings: MileageReading[],
  services: ServiceRecord[],
): OdometerValue | null {
  let best: OdometerValue | null = null;
  for (const { mileage, date } of [...readings, ...services]) {
    if (!best || mileage > best.mileage || (mileage === best.mileage && date > best.date)) {
      best = { mileage, date };
    }
  }
  return best;
}

interface OdometerPoint {
  date: string;
  mileage: number;
}

/**
 * Average miles per day over the last year of odometer data (service records
 * and readings). Returns null when there isn't enough history to be useful:
 * fewer than 2 points or less than 30 days between them.
 */
export function estimateMilesPerDay(points: OdometerPoint[]): number | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date) || a.mileage - b.mileage);
  const latest = sorted[sorted.length - 1];
  const yearAgo = addDays(latest.date, -365);
  const first = sorted.find((p) => p.date >= yearAgo)!;

  const days = daysBetween(first.date, latest.date);
  const miles = latest.mileage - first.mileage;
  if (days < 30 || miles <= 0) return null;
  return miles / days;
}

/** Rough date the car reaches `targetMileage` at the current pace. */
export function estimateDateAtMileage(
  targetMileage: number,
  current: OdometerValue,
  milesPerDay: number | null,
): string | null {
  if (milesPerDay === null || targetMileage <= current.mileage) return null;
  return addDays(current.date, Math.ceil((targetMileage - current.mileage) / milesPerDay));
}

export type MileageEntryWarning = 'lower-than-current' | 'big-jump';

/** A jump this large since the last reading is more likely a typo than real driving. */
export const BIG_JUMP_MILES = 5000;

/** Sanity checks for a newly typed odometer reading. */
export function checkMileageEntry(
  entered: number,
  current: OdometerValue | null,
): MileageEntryWarning | null {
  if (!current) return null;
  if (entered < current.mileage) return 'lower-than-current';
  if (entered - current.mileage > BIG_JUMP_MILES) return 'big-jump';
  return null;
}
