import { SignJWT, jwtVerify } from "jose";
import { SESSION_TTL_SECONDS } from "./constants";
import { AuthConfigError } from "./errors";

const TOKEN_ISSUER = "ai-file-agent-starter";
const TOKEN_AUDIENCE = "chat-ui";
const MIN_SECRET_LENGTH = 32;

/** Exported for tests that need to mint tokens with the same claims. */
export { TOKEN_AUDIENCE, TOKEN_ISSUER };

export interface Session {
  email: string;
}

/**
 * Reads `AUTH_SECRET`. HS256 requires at least 256 bits of key material, so a
 * short or missing secret is a hard configuration error instead of a weak key.
 */
export function getAuthSecret(): Uint8Array {
  const raw = process.env.AUTH_SECRET?.trim();

  if (!raw) {
    throw new AuthConfigError(
      "AUTH_SECRET is not set. Generate one (for example `openssl rand -base64 32`) and add it to the server environment."
    );
  }

  if (raw.length < MIN_SECRET_LENGTH) {
    throw new AuthConfigError(
      `AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`
    );
  }

  return new TextEncoder().encode(raw);
}

export async function createSessionToken(email: string): Promise<string> {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getAuthSecret());
}

/**
 * Verifies a session JWT. Returns `null` for missing, malformed, expired, or
 * foreign-signed tokens. Throws only when `AUTH_SECRET` itself is unusable.
 */
export async function verifySessionToken(
  token: string | null | undefined
): Promise<Session | null> {
  if (!token) {
    return null;
  }

  const secret = getAuthSecret();

  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
      algorithms: ["HS256"],
    });

    const email = payload.email;
    if (typeof email !== "string" || email.length === 0) {
      return null;
    }

    return { email };
  } catch {
    return null;
  }
}

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
}

/**
 * Cookie attributes for the session. `Secure` is production-only: a secure
 * cookie is never stored over plain http, which would break local development.
 */
export function sessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
