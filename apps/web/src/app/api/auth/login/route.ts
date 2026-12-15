import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import {
  DUMMY_PASSWORD_HASH,
  getAuthConfig,
  verifyDemoPassword,
} from "@/lib/auth/config";
import {
  isAllowedEmail,
  isValidEmailFormat,
  normalizeEmail,
} from "@/lib/auth/email";
import { AuthConfigError } from "@/lib/auth/errors";
import {
  clearLoginFailures,
  isLoginRateLimited,
  recordLoginFailure,
} from "@/lib/auth/rate-limit";
import { createSessionToken, sessionCookieOptions } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_EMAIL_LENGTH = 320;
const MAX_PASSWORD_LENGTH = 1024;

function authError(
  status: number,
  code: string,
  message: string
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

function configError(): NextResponse {
  return authError(
    500,
    "CONFIG_ERROR",
    "Login is not configured on this deployment."
  );
}

/**
 * Validates the shared demo password for an allowlisted email and sets the
 * signed httpOnly session cookie. Failures are generic: the response never
 * reveals whether the email exists on the allowlist.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return authError(400, "INVALID_REQUEST", "Expected a JSON body.");
  }

  const record = (payload ?? {}) as Record<string, unknown>;
  const emailRaw = typeof record.email === "string" ? record.email : "";
  const password = typeof record.password === "string" ? record.password : "";

  if (
    !emailRaw ||
    !password ||
    emailRaw.length > MAX_EMAIL_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return authError(
      400,
      "INVALID_REQUEST",
      "Email and password are required."
    );
  }

  const email = normalizeEmail(emailRaw);
  if (!isValidEmailFormat(email)) {
    return authError(
      400,
      "INVALID_REQUEST",
      "Email and password are required."
    );
  }

  if (isLoginRateLimited(email)) {
    return authError(
      429,
      "RATE_LIMITED",
      "Too many failed attempts. Try again in 15 minutes."
    );
  }

  let config: ReturnType<typeof getAuthConfig>;
  try {
    config = getAuthConfig();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error("Login is misconfigured:", error.message);
      return configError();
    }
    throw error;
  }

  const allowed = isAllowedEmail(email, config.allowedEmails);

  // Always run one bcrypt comparison so response timing does not reveal
  // whether the email is on the allowlist.
  const passwordMatches = await verifyDemoPassword(
    password,
    allowed ? config.passwordHash : DUMMY_PASSWORD_HASH
  );

  if (!allowed || !passwordMatches) {
    recordLoginFailure(email);
    return authError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  clearLoginFailures(email);

  let token: string;
  try {
    token = await createSessionToken(email);
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error("Login is misconfigured:", error.message);
      return configError();
    }
    throw error;
  }

  const response = NextResponse.json({ email }, { status: 200 });
  response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
  return response;
}
