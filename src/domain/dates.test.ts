import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, monthStart, todayIso } from './dates';

describe('dates', () => {
  it('adds months across a year boundary', () => {
    expect(addMonths('2026-11-04', 12)).toBe('2027-11-04');
    expect(addMonths('2025-12-15', 1)).toBe('2026-01-15');
  });

  it('clamps to the last day of shorter months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29'); // leap year
  });

  it('adds days and counts days between dates', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(daysBetween('2026-12-31', '2026-12-01')).toBe(-30);
  });

  it('turns a month into its first day', () => {
    expect(monthStart('2025-01')).toBe('2025-01-01');
  });

  it('formats today in the local calendar', () => {
    expect(todayIso(new Date(2026, 11, 1, 23, 30))).toBe('2026-12-01');
  });
});
