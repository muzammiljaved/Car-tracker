import { describe, expect, it } from 'vitest';
import { parseMoney, parseWholeNumber } from './parse';

describe('input parsing', () => {
  it('reads mileage with commas, spaces or "mi"', () => {
    expect(parseWholeNumber('27,113')).toBe(27113);
    expect(parseWholeNumber(' 27113 mi')).toBe(27113);
    expect(parseWholeNumber('27.5')).toBeNull();
    expect(parseWholeNumber('')).toBeNull();
  });

  it('reads money; empty means not recorded', () => {
    expect(parseMoney('$1,234.50')).toBe(1234.5);
    expect(parseMoney('0')).toBe(0);
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('abc')).toBeNaN();
    expect(parseMoney('1.999')).toBeNaN();
  });
});
