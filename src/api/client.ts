/**
 * Browser-side calls to our serverless functions. Every answer is validated
 * with the shared contract before the page sees it.
 */
import type { z } from 'zod';
import {
  advisorAnswerSchema,
  apiErrorSchema,
  invoiceReadResponseSchema,
  type AdvisorAnswer,
  type AdvisorRequest,
  type ApiErrorCode,
  type InvoiceReadRequest,
  type InvoiceReadResponse,
} from '@/domain/aiContract';

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode | 'network' | 'timeout',
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function postJson<S extends z.ZodTypeAny>(
  path: string,
  body: unknown,
  schema: S,
  timeoutMs = 40_000,
): Promise<z.output<S>> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if ((error as Error).name === 'TimeoutError') {
      throw new ApiError('timeout', 'That took too long. Please try again.');
    }
    throw new ApiError('network', "Couldn't reach the server. Check your connection.");
  }

  // Static hosting without functions answers /api/* with the app's HTML page.
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError('server-error', "The AI server isn't running here.");
  }
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(data);
    if (parsed.success) throw new ApiError(parsed.data.error.code, parsed.data.error.message);
    throw new ApiError('server-error', `Something went wrong (${response.status}).`);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new ApiError('ai-bad-answer', "The answer couldn't be read. Try again.");
  return parsed.data;
}

export const askAdvisor = (request: AdvisorRequest): Promise<AdvisorAnswer> =>
  postJson('/api/advisor', request, advisorAnswerSchema);

export const readInvoice = (request: InvoiceReadRequest): Promise<InvoiceReadResponse> =>
  postJson('/api/read-invoice', request, invoiceReadResponseSchema, 60_000);
