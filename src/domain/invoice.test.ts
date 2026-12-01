import { describe, expect, it } from 'vitest';
import { invoiceExtractionSchema } from './aiContract';
import { extractionToDraft } from './invoice';

describe('extractionToDraft', () => {
  it('maps a clean reading into a form draft', () => {
    const result = extractionToDraft(
      invoiceExtractionSchema.parse({
        date: '2026-11-04',
        mileage: 26750,
        provider: 'dealer',
        services: [
          { description: 'Oil change & filter', type: 'oil-change', costUsd: 0 },
          { description: 'Wynns fuel system additive', type: 'fuel-additive', costUsd: 19.999 },
        ],
        recommendations: [
          { description: 'Replace engine air filter', serviceType: 'engine-air-filter' },
        ],
      }),
    );
    expect(result.notes).toEqual([]);
    expect(result.draft).toEqual({
      date: '2026-11-04',
      mileage: 26750,
      provider: 'dealer',
      services: [
        { type: 'oil-change', costUsd: 0 },
        { type: 'fuel-additive', costUsd: 20, notes: 'Wynns fuel system additive' },
      ],
      recommendations: [
        { description: 'Replace engine air filter', serviceType: 'engine-air-filter' },
      ],
    });
  });

  it('scrubs personal details out of every text field', () => {
    const { draft } = extractionToDraft(
      invoiceExtractionSchema.parse({
        date: '2026-11-04',
        mileage: 26750,
        provider: 'dealer',
        services: [
          {
            description: 'Inspection VIN KMHLM4AJ1SU123456',
            type: 'multi-point-inspection',
            costUsd: 0,
          },
        ],
        recommendations: [{ description: 'Call 555-123-4567 to book brakes', serviceType: null }],
      }),
    );
    expect(JSON.stringify(draft)).not.toMatch(/KMHLM4AJ1SU123456|555-123-4567/);
  });

  it('drops unreadable values and explains what is missing', () => {
    const result = extractionToDraft(
      invoiceExtractionSchema.parse({
        date: 'Nov 4th',
        mileage: -5,
        provider: 'robot',
        services: [],
        recommendations: [{ description: '   ', serviceType: 'nonsense' }],
      }),
    );
    expect(result.draft).toEqual({ recommendations: [] });
    expect(result.notes).toHaveLength(3);
  });

  it('turns an unknown service type into "other" instead of failing', () => {
    const parsed = invoiceExtractionSchema.parse({
      date: null,
      mileage: null,
      provider: null,
      services: [{ description: 'Headlight restoration', type: 'headlight-polish', costUsd: 49 }],
      recommendations: [],
    });
    expect(extractionToDraft(parsed).draft.services).toEqual([
      { type: 'other', costUsd: 49, notes: 'Headlight restoration' },
    ]);
  });
});
