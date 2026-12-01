import { describe, expect, it } from 'vitest';
import { formatDate, formatGain, formatMiles, formatUsd, formatUsdRange } from './format';

describe('format', () => {
  it('formats miles, money and dates', () => {
    expect(formatMiles(27113)).toBe('27,113 mi');
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(89.5)).toBe('$89.50');
    expect(formatUsd(null)).toBe('Not recorded');
    expect(formatDate('2026-11-04')).toBe('Nov 4, 2026');
  });

  it('formats estimate ranges', () => {
    expect(formatGain({ min: 5, max: 10 }, 'hp')).toBe('+5–10 hp');
    expect(formatGain({ min: 8, max: 8 }, 'hp')).toBe('+8 hp');
    expect(formatGain({ min: 0, max: 0 }, 'hp')).toBe('No change');
    expect(formatGain({ min: -3, max: 5 }, 'lb-ft')).toBe('−3 to +5 lb-ft');
    expect(formatGain({ min: 0, max: 5 }, 'lb-ft')).toBe('up to +5 lb-ft');
    expect(formatUsdRange({ min: 500, max: 1200 })).toBe('$500–$1,200');
  });
});
