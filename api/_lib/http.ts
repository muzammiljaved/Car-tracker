/**
 * Small helpers for the serverless functions. They use the web-standard
 * Request/Response objects, which work on Vercel, in tests and in the dev server.
 */
import type { ApiErrorCode } from '../../src/domain/aiContract.js';

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store', // answers are personal and change; never cache them
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...headers } });
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  status: number,
  headers: Record<string, string> = {},
): Response {
  return json({ error: { code, message } }, status, headers);
}

/** Reads a JSON body, refusing anything larger than `maxBytes` (protects memory and quota). */
export async function readJsonBody(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) {
    return { ok: false, response: apiError('bad-request', 'Request is too large', 413) };
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    return { ok: false, response: apiError('bad-request', 'Request is too large', 413) };
  }
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: apiError('bad-request', 'Body must be JSON', 400) };
  }
}

/**
 * Browsers send an Origin header with every POST from a page. If it's another
 * website, refuse: other sites shouldn't spend this app's AI quota through
 * their visitors. (Scripts can fake headers; the rate limit covers those.)
 */
export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const host =
      request.headers.get('x-forwarded-host') ??
      request.headers.get('host') ??
      new URL(request.url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Caller's IP as reported by the hosting proxy (used only as a rate-limit key, never stored). */
export function clientKey(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/** First readable message from a Zod error, for a 400 response. */
export function firstIssue(error: {
  issues: { message: string; path: (string | number)[] }[];
}): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid request';
  return issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message;
}
