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
