/** Helpers for endpoint tests: a fake Gemini and request builders. No network needed. */
import { vi } from 'vitest';
import type { EndpointDeps } from './endpoint.js';
import { createRateLimiter } from './rateLimit.js';

/** A fetch that answers like Gemini with the given JSON (or a given HTTP status). */
export function fakeGemini(answer: unknown, status = 200) {
  return vi.fn(async () =>
    status === 200
      ? new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }],
          }),
          { status: 200 },
        )
      : new Response('{}', { status }),
  ) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

export function deps(fetchImpl: typeof fetch, overrides: Partial<EndpointDeps> = {}): EndpointDeps {
  return {
    env: { GEMINI_API_KEY: 'test-key' },
    fetch: fetchImpl,
    limiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
    ...overrides,
  };
}

export function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`https://cartracker.example${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'cartracker.example', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** Response body as loosely-typed JSON, for assertions in tests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const readJson = async (response: Response): Promise<any> => response.json();
