import { DEFAULT_AUTH_RATE_LIMIT } from './env';

const MIN_RATE_LIMIT = 1;

function readPositiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);

  if (Number.isFinite(parsed) && parsed >= MIN_RATE_LIMIT) {
    return parsed;
  }

  return fallback;
}

/**
 * Route-level throttling options are evaluated per request by the throttler guard.
 * Reading `process.env` lazily lets the stricter auth limits follow the environment
 * loaded by `ConfigModule` without hard-coding numbers into decorators.
 */
export function authRateLimit(): number {
  return readPositiveNumber(process.env.AUTH_RATE_LIMIT_LIMIT, DEFAULT_AUTH_RATE_LIMIT.limit);
}

export function authRateLimitTtl(): number {
  return readPositiveNumber(process.env.AUTH_RATE_LIMIT_TTL_MS, DEFAULT_AUTH_RATE_LIMIT.ttl);
}
