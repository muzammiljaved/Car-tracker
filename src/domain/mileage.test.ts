import { describe, expect, it } from 'vitest';
import { getCurrentMileage } from './mileage';
import type { ServiceRecord } from './schemas';

const service = (date: string, mileage: number): ServiceRecord => ({
  id: date,
  date,
  mileage,
  type: 'oil-change',
  provider: 'dealer',
  costUsd: 0,
});

describe('getCurrentMileage', () => {
  it('returns null when nothing is logged', () => {
    expect(getCurrentMileage([], [])).toBeNull();
  });

  it('takes the highest value across readings and services', () => {
    const readings = [{ id: 'a', date: '2026-11-29', mileage: 27113 }];
    expect(getCurrentMileage(readings, [service('2026-11-04', 26750)])).toEqual({
      mileage: 27113,
      date: '2026-11-29',
    });
    expect(getCurrentMileage(readings, [service('2026-12-05', 27400)])?.mileage).toBe(27400);
  });

  it('ignores the order entries were logged in', () => {
    const readings = [
      { id: 'b', date: '2026-12-01', mileage: 27200 },
      { id: 'a', date: '2026-11-01', mileage: 26500 },
    ];
    expect(getCurrentMileage(readings, [])?.mileage).toBe(27200);
  });
});
