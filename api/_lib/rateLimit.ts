/**
 * A simple "N requests per minute per caller" limit, kept in memory.
 *
 * Honest limitation: each serverless instance has its own memory, so this is
 * a speed bump, not a guarantee. A shared store (e.g. Upstash Redis) would make
 * it exact. Gemini's own free-tier limits are the final backstop.
 */
export function createRateLimiter({
  limit,
  windowMs,
  now = () => Date.now(),
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
}) {
  const hits = new Map<string, number[]>();

  return {
    /** Returns 0 if allowed, otherwise seconds until the caller may try again. */
    check(key: string): number {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((time) => t - time < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return Math.ceil((windowMs - (t - recent[0])) / 1000);
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 5000) hits.clear(); // keep memory bounded
      return 0;
    },
  };
}
