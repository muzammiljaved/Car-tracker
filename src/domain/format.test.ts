import { describe, expect, it } from 'vitest';
import { formatDate, formatMiles, formatUsd } from './format';

describe('format', () => {
  it('formats miles, money and dates', () => {
    expect(formatMiles(27113)).toBe('27,113 mi');
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(89.5)).toBe('$89.50');
    expect(formatUsd(null)).toBe('Not recorded');
    expect(formatDate('2026-11-04')).toBe('Nov 4, 2026');
  });
});
