import bcrypt from "bcryptjs";
import { parseAllowedEmails } from "./email";
import { AuthConfigError } from "./errors";

export interface AuthConfig {
  allowedEmails: string[];
  passwordHash: string;
}

/**
 * `.env*.local` files are processed by Next with variable expansion, which
 * turns a raw `$2b$10$…` bcrypt hash into an empty string. The documented way
 * to keep it is `\$2b\$10\$…` in the file; deployments that set the variable
 * directly (for example a Vercel project setting) use the raw hash. bcrypt
 * hashes never contain backslashes, so unescaping `\$` is always safe and
 * lets both forms work.
 */
function normalizePasswordHash(raw: string | undefined): string {
  return (raw?.trim() ?? "").replace(/\\\$/g, "$");
}

/**
 * Reads and validates the allowlist and the shared demo password hash.
 * Missing values are configuration errors: the demo never opens up silently.
 */
export function getAuthConfig(): AuthConfig {
  const allowedEmails = parseAllowedEmails(process.env.ALLOWED_EMAILS);
  const passwordHash = normalizePasswordHash(process.env.DEMO_PASSWORD_HASH);

  if (allowedEmails.length === 0) {
    throw new AuthConfigError(
      "ALLOWED_EMAILS is not set. Add a comma-separated list of allowed emails."
    );
  }

  if (!passwordHash) {
    throw new AuthConfigError(
      "DEMO_PASSWORD_HASH is not set. Add a bcrypt hash of the shared demo password."
    );
  }

  return { allowedEmails, passwordHash };
}

/**
 * Compares a submitted password with the shared bcrypt hash. Malformed hashes
 * and bcrypt failures are treated as a mismatch, never as success.
 */
export async function verifyDemoPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}

/**
 * Valid bcrypt hash of a random throwaway value. Used to run one bcrypt
 * comparison for unknown emails so response timing does not reveal whether an
 * address is on the allowlist.
 */
export const DUMMY_PASSWORD_HASH =
  "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";
