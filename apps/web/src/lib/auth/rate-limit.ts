import {
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
  LOGIN_RATE_LIMIT_MAX_BUCKETS,
  LOGIN_RATE_LIMIT_WINDOW_MS,
} from "./constants";
import { normalizeEmail } from "./email";

interface Bucket {
  attempts: number;
  resetAt: number;
}

/**
 * Best-effort in-memory login throttle. On serverless each instance keeps its
 * own map, so this slows brute force but is not a distributed guarantee. The
 * limitation is documented in `docs/file-handling.md`.
 */
const buckets = new Map<string, Bucket>();

function getLiveBucket(email: string, now: number): Bucket | undefined {
  const bucket = buckets.get(email);
  if (!bucket) {
    return undefined;
  }

  if (now >= bucket.resetAt) {
    buckets.delete(email);
    return undefined;
  }

  return bucket;
}

export function isLoginRateLimited(
  email: string,
  now: number = Date.now()
): boolean {
  const bucket = getLiveBucket(normalizeEmail(email), now);
  return (
    bucket !== undefined && bucket.attempts >= LOGIN_RATE_LIMIT_MAX_ATTEMPTS
  );
}

export function recordLoginFailure(
  email: string,
  now: number = Date.now()
): void {
  const key = normalizeEmail(email);
  const bucket = getLiveBucket(key, now);

  if (!bucket) {
    if (buckets.size >= LOGIN_RATE_LIMIT_MAX_BUCKETS) {
      buckets.clear();
    }
    buckets.set(key, {
      attempts: 1,
      resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS,
    });
    return;
  }

  bucket.attempts += 1;
}

export function clearLoginFailures(email: string): void {
  buckets.delete(normalizeEmail(email));
}

/** Test helper: drops every bucket so tests stay independent. */
export function resetLoginRateLimits(): void {
  buckets.clear();
}
