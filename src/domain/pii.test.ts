import { describe, expect, it } from 'vitest';
import { scrubPii } from './pii';

describe('scrubPii', () => {
  it('removes VINs, emails, phone numbers and street addresses', () => {
    expect(scrubPii('VIN KMHLM4AJ1SU123456 checked')).toBe('VIN [VIN removed] checked');
    expect(scrubPii('Call (555) 123-4567 or 555-987-6543')).toBe(
      'Call [phone removed] or [phone removed]',
    );
    expect(scrubPii('Receipt sent to jane.doe+car@mail.example.com')).toBe(
      'Receipt sent to [email removed]',
    );
    expect(scrubPii('Customer at 1234 Oak Hill Rd. paid')).toBe(
      'Customer at [address removed] paid',
    );
  });

  it('keeps normal service text, mileage and part numbers', () => {
    const text = '0W-20 full synthetic, 5 qt. Filter 26300-35505 at 26,750 mi. Cost $89.95';
    expect(scrubPii(text)).toBe(text);
  });
});
