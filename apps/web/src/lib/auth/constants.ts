/** Name of the httpOnly session cookie set by the login route. */
export const SESSION_COOKIE_NAME = "demo_session";

/** Session lifetime: 7 days, as fixed in the starter plan (stage 5). */
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

/** Header the agent backend uses to read attachments without a user session. */
export const SERVICE_TOKEN_HEADER = "x-agent-service-token";

/** Failed login attempts allowed per email inside the window below. */
export const LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 5;

/** Sliding window for the in-memory login rate limiter. */
export const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

/** Upper bound on rate-limiter buckets so a hostile client cannot grow it. */
export const LOGIN_RATE_LIMIT_MAX_BUCKETS = 5_000;
