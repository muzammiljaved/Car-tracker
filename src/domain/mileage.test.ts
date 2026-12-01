import { describe, expect, it } from 'vitest';
import {
  checkMileageEntry,
  estimateDateAtMileage,
  estimateMilesPerDay,
  getCurrentMileage,
} from './mileage';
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

describe('estimateMilesPerDay', () => {
  const p = (date: string, mileage: number) => ({ date, mileage });

  it('needs at least 30 days of history', () => {
    expect(estimateMilesPerDay([])).toBeNull();
    expect(estimateMilesPerDay([p('2026-11-01', 26000), p('2026-11-20', 27000)])).toBeNull();
  });

  it('averages over the last year only', () => {
    const rate = estimateMilesPerDay([
      p('2025-01-15', 10), // older than a year before the latest point: ignored
      p('2026-03-09', 6852),
      p('2026-11-29', 27113),
    ]);
    expect(rate).toBeCloseTo((27113 - 6852) / 265, 5);
  });
});

describe('estimateDateAtMileage', () => {
  it('projects forward at the current pace', () => {
    expect(estimateDateAtMileage(27213, { date: '2026-12-01', mileage: 27113 }, 50)).toBe(
      '2026-12-03',
    );
  });

  it('returns null without a pace or for a mileage already passed', () => {
    expect(estimateDateAtMileage(30000, { date: '2026-12-01', mileage: 27113 }, null)).toBeNull();
    expect(estimateDateAtMileage(20000, { date: '2026-12-01', mileage: 27113 }, 50)).toBeNull();
  });
});

describe('checkMileageEntry', () => {
  const current = { date: '2026-11-29', mileage: 27113 };

  it('accepts a normal new reading', () => {
    expect(checkMileageEntry(27300, current)).toBeNull();
    expect(checkMileageEntry(27113, current)).toBeNull();
  });

  it('flags readings that go backwards or jump suspiciously far', () => {
    expect(checkMileageEntry(20029, current)).toBe('lower-than-current');
    expect(checkMileageEntry(37113, current)).toBe('big-jump');
  });
});
