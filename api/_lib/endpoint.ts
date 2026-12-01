/** Checks every AI request goes through before any AI call is made. */
import { geminiConfigFromEnv, type Env, type GeminiConfig } from './gemini.js';
import { apiError, clientKey, isAllowedOrigin, readJsonBody } from './http.js';
import { createRateLimiter } from './rateLimit.js';

export interface EndpointDeps {
  env: Env;
  fetch: typeof fetch;
  limiter: ReturnType<typeof createRateLimiter>;
}

export const defaultDeps = (limit: number): EndpointDeps => ({
  env: process.env,
  fetch: globalThis.fetch,
  limiter: createRateLimiter({ limit, windowMs: 60_000 }),
});

export async function guard(
  request: Request,
  deps: EndpointDeps,
  maxBytes: number,
): Promise<{ ok: true; body: unknown; config: GeminiConfig } | { ok: false; response: Response }> {
  if (request.method !== 'POST') {
    return { ok: false, response: apiError('bad-request', 'Use POST', 405, { Allow: 'POST' }) };
  }
  if (!isAllowedOrigin(request)) {
    return { ok: false, response: apiError('forbidden', 'Not allowed from this site', 403) };
  }
  const retryAfter = deps.limiter.check(clientKey(request));
  if (retryAfter > 0) {
    return {
      ok: false,
      response: apiError('rate-limited', `Too many requests. Try again in ${retryAfter}s.`, 429, {
        'Retry-After': String(retryAfter),
      }),
    };
  }
  const config = geminiConfigFromEnv(deps.env, deps.fetch);
  if (!config) {
    return {
      ok: false,
      response: apiError('not-configured', 'AI is not set up yet: GEMINI_API_KEY is missing.', 503),
    };
  }
  const read = await readJsonBody(request, maxBytes);
  if (!read.ok) return read;
  return { ok: true, body: read.body, config };
}
