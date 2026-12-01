/**
 * Minimal Google Gemini client using plain fetch (no SDK), asking for JSON in
 * a fixed shape ("structured output"). Swapping AI providers means rewriting
 * only this file.
 */

export interface GeminiConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  fetch: typeof fetch;
  timeoutMs: number;
}

export type Env = Record<string, string | undefined>;

/** Reads settings from environment variables. Returns null when no key is set. */
export function geminiConfigFromEnv(
  env: Env,
  fetchImpl: typeof fetch = fetch,
): GeminiConfig | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    model: env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    // Overridable only so local end-to-end tests can point at a fake server.
    baseUrl: env.GEMINI_BASE_URL?.trim() || 'https://generativelanguage.googleapis.com/v1beta',
    fetch: fetchImpl,
    timeoutMs: 25_000,
  };
}

export class GeminiError extends Error {
  constructor(
    readonly kind: 'rate-limited' | 'unavailable' | 'bad-answer',
    message: string,
  ) {
    super(message);
    this.name = 'GeminiError';
  }
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

interface GenerateJsonOptions {
  system: string;
  parts: Part[];
  /** Gemini's JSON schema (an OpenAPI subset) for the answer. */
  responseSchema: Record<string, unknown>;
  temperature?: number;
}

/** Sends one request and returns the parsed JSON answer (not yet validated). */
export async function generateJson(
  config: GeminiConfig,
  options: GenerateJsonOptions,
): Promise<unknown> {
  const url = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`;
  let response: Response;
  try {
    response = await config.fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey, // header, not URL, so the key never shows up in logs
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: options.system }] },
        contents: [{ role: 'user', parts: options.parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: options.responseSchema,
          temperature: options.temperature ?? 0.3,
        },
      }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch {
    throw new GeminiError('unavailable', 'Could not reach the AI service');
  }

  if (response.status === 429) throw new GeminiError('rate-limited', 'AI quota reached');
  if (!response.ok) throw new GeminiError('unavailable', `AI service returned ${response.status}`);

  const data = (await response.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  } | null;
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!text) throw new GeminiError('bad-answer', 'AI returned no answer');
  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError('bad-answer', 'AI answer was not valid JSON');
  }
}

/** Maps a Gemini failure to the app's API error. */
export function geminiErrorToApi(error: unknown): {
  code: 'rate-limited' | 'ai-unavailable' | 'ai-bad-answer';
  message: string;
  status: number;
} {
  if (error instanceof GeminiError && error.kind === 'rate-limited') {
    return {
      code: 'rate-limited',
      message: 'The AI is busy right now. Try again in a minute.',
      status: 429,
    };
  }
  if (error instanceof GeminiError && error.kind === 'bad-answer') {
    return {
      code: 'ai-bad-answer',
      message: "The AI's answer couldn't be read. Try again.",
      status: 502,
    };
  }
  return {
    code: 'ai-unavailable',
    message: 'The AI service is unavailable. Try again later.',
    status: 502,
  };
}
