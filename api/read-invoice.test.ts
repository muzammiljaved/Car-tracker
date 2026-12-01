import { describe, expect, it } from 'vitest';
import { createReadInvoiceHandler } from './read-invoice';
import { deps, fakeGemini, post, readJson } from './_lib/testUtils';

const image = { imageBase64: 'A'.repeat(200), mimeType: 'image/jpeg' };

describe('POST /api/read-invoice', () => {
  it('returns a scrubbed draft and sends the image to the AI', async () => {
    const gemini = fakeGemini({
      date: '2026-11-04',
      mileage: 20029,
      provider: 'dealer',
      services: [
        { description: 'Oil change & filter', type: 'oil-change', costUsd: 0 },
        {
          description: 'Inspection for VIN KMHLM4AJ1SU123456',
          type: 'multi-point-inspection',
          costUsd: 0,
        },
      ],
      recommendations: [{ description: 'Engine air filter', serviceType: 'engine-air-filter' }],
    });
    const response = await createReadInvoiceHandler(deps(gemini))(post('/api/read-invoice', image));
    expect(response.status).toBe(200);
    const body = await readJson(response);
    expect(body.draft.mileage).toBe(20029); // passed through; the form warns about it
    expect(JSON.stringify(body)).not.toContain('KMHLM4AJ1SU123456');
    expect(body.draft.recommendations).toEqual([
      { description: 'Engine air filter', serviceType: 'engine-air-filter' },
    ]);
    const sent = JSON.parse(String((gemini.mock.calls[0] as [string, RequestInit])[1].body));
    expect(sent.contents[0].parts[0].inlineData).toEqual({
      mimeType: 'image/jpeg',
      data: image.imageBase64,
    });
  });

  it('rejects unsupported image types and oversized photos', async () => {
    const gemini = fakeGemini({});
    const handler = createReadInvoiceHandler(deps(gemini));
    expect(
      (await handler(post('/api/read-invoice', { ...image, mimeType: 'image/gif' }))).status,
    ).toBe(400);
    const huge = { ...image, imageBase64: 'A'.repeat(3_100_000) };
    expect((await handler(post('/api/read-invoice', huge))).status).toBe(413);
    expect(gemini).not.toHaveBeenCalled();
  });

  it('explains when the AI answer is unusable', async () => {
    const response = await createReadInvoiceHandler(deps(fakeGemini('just text')))(
      post('/api/read-invoice', image),
    );
    expect(response.status).toBe(502);
    expect((await readJson(response)).error.code).toBe('ai-bad-answer');
  });
});
