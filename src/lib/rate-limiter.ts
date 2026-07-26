/**
 * Simple in-memory rate limiter for development/prototype use.
 * For production, consider using a Redis-based solution like `rate-limit-redis`.
 */

type RateLimitStore = Map<
  string,
  { count: number; resetAt: number }
>;

const store: RateLimitStore = new Map();

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  max: number; // Max requests per window
}

export function createRateLimiter(config: RateLimitConfig) {
  return function rateLimit(identifier: string): { allowed: boolean; retryAfter?: number } {
    const now = Date.now();
    const key = `${config.windowMs}-${config.max}-${identifier}`;
    const record = store.get(key);

    if (!record || now > record.resetAt) {
      // First request or window expired
      store.set(key, { count: 1, resetAt: now + config.windowMs });
      return { allowed: true };
    }

    if (record.count >= config.max) {
      // Rate limit exceeded
      const retryAfter = Math.ceil((record.resetAt - now) / 1000);
      return { allowed: false, retryAfter };
    }

    // Increment count
    record.count++;
    store.set(key, record);
    return { allowed: true };
  };
}

// Pre-configured rate limiters
export const uploadRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // 5 uploads per minute per IP
});

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute per IP
});

export function getRateLimitHeaders(retryAfter?: number): Record<string, string> {
  return {
    "X-RateLimit-Limit": "30",
    "X-RateLimit-Remaining": retryAfter ? "0" : "29",
    "X-RateLimit-Reset": String(
      retryAfter
        ? Math.floor(Date.now() / 1000) + retryAfter
        : Math.floor(Date.now() / 1000) + 60
    ),
    ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
  };
}
