import { describe, expect, it } from 'vitest';
import { createAdvisorHandler } from './advisor';
import { createRateLimiter } from './_lib/rateLimit';
import { deps, fakeGemini, post, readJson } from './_lib/testUtils';

const car = {
  year: 2025,
  make: 'Hyundai',
  model: 'Elantra',
  trim: 'N Line',
  engine: {
    name: 'Smartstream G1.6 T-GDi',
    displacementL: 1.6,
    aspiration: 'turbocharged',
    horsepower: 201,
    torqueLbFt: 195,
  },
  transmission: '7-speed DCT',
  drivetrain: 'FWD',
};
const request = { question: 'If I add a cat-back exhaust, how will it change performance?', car };

const goodAnswer = {
  partName: 'Cat-back exhaust',
  category: 'performance',
  summary: 'Mostly sound; small power change.',
  horsepowerGain: { min: 0, max: 5 },
  torqueGainLbFt: { min: 0, max: 5 },
  costUsd: { min: 500, max: 1200 },
  sound: 'Deeper tone, some drone at highway speed.',
  pros: ['Better sound'],
  cons: ['Possible drone'],
  watchOutFor: ['Local noise laws'],
  confidence: 'medium',
};

describe('POST /api/advisor', () => {
  it('returns a validated answer and sends the key in a header, not the URL', async () => {
    const gemini = fakeGemini(goodAnswer);
    const response = await createAdvisorHandler(deps(gemini))(post('/api/advisor', request));
    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual(goodAnswer);

    const [url, init] = gemini.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain('test-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    expect(String(init.body)).toContain('cat-back exhaust');
  });

  it('says AI is not set up when there is no key', async () => {
    const handler = createAdvisorHandler(deps(fakeGemini(goodAnswer), { env: {} }));
    const response = await handler(post('/api/advisor', request));
    expect(response.status).toBe(503);
    expect((await readJson(response)).error.code).toBe('not-configured');
  });

  it('rejects bad input before calling the AI', async () => {
    const gemini = fakeGemini(goodAnswer);
    const handler = createAdvisorHandler(deps(gemini));
    expect((await handler(post('/api/advisor', { ...request, question: '' }))).status).toBe(400);
    expect((await handler(post('/api/advisor', 'not json'))).status).toBe(400);
    expect(
      (await handler(post('/api/advisor', { ...request, question: 'x'.repeat(600) }))).status,
    ).toBe(400);
    expect(gemini).not.toHaveBeenCalled();
  });

  it('refuses other websites and non-POST requests', async () => {
    const handler = createAdvisorHandler(deps(fakeGemini(goodAnswer)));
    const foreign = post('/api/advisor', request, { origin: 'https://evil.example' });
    expect((await handler(foreign)).status).toBe(403);
    const same = post('/api/advisor', request, { origin: 'https://cartracker.example' });
    expect((await handler(same)).status).toBe(200);
    const get = new Request('https://cartracker.example/api/advisor');
    expect((await handler(get)).status).toBe(405);
  });

  it('rate-limits repeated calls from the same caller', async () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    const handler = createAdvisorHandler(deps(fakeGemini(goodAnswer), { limiter }));
    const call = () => handler(post('/api/advisor', request, { 'x-forwarded-for': '1.2.3.4' }));
    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(200);
    const third = await call();
    expect(third.status).toBe(429);
    expect(Number(third.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('turns AI failures into friendly errors', async () => {
    const busy = await createAdvisorHandler(deps(fakeGemini(null, 429)))(
      post('/api/advisor', request),
    );
    expect(busy.status).toBe(429);
    const down = await createAdvisorHandler(deps(fakeGemini(null, 500)))(
      post('/api/advisor', request),
    );
    expect((await readJson(down)).error.code).toBe('ai-unavailable');
    const nonsense = await createAdvisorHandler(deps(fakeGemini({ hp: 'lots' })))(
      post('/api/advisor', request),
    );
    expect((await readJson(nonsense)).error.code).toBe('ai-bad-answer');
  });
});
