import { timingSafeEqual } from "node:crypto";
import { SERVICE_TOKEN_HEADER } from "./constants";

/**
 * Shared secret between the web app and the agent backend. Server-side only:
 * it must never be exposed through `NEXT_PUBLIC_*`.
 */
export function getServiceToken(): string | null {
  const token = process.env.AGENT_FILE_SERVICE_TOKEN?.trim();
  return token ? token : null;
}

/**
 * Constant-time comparison of the presented and expected service tokens.
 * Length mismatch short-circuits (token length is not secret); equal-length
 * values are compared with `timingSafeEqual`.
 */
export function isValidServiceToken(
  provided: string | null | undefined,
  expected: string | null
): boolean {
  if (!provided || !expected) {
    return false;
  }

  const providedBytes = Buffer.from(provided, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");

  if (providedBytes.length !== expectedBytes.length) {
    return false;
  }

  return timingSafeEqual(providedBytes, expectedBytes);
}

/** True when the request carries the configured agent service token. */
export function hasValidServiceToken(headers: {
  get(name: string): string | null;
}): boolean {
  return isValidServiceToken(
    headers.get(SERVICE_TOKEN_HEADER),
    getServiceToken()
  );
}
