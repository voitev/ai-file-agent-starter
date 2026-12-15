import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "./constants";
import { AuthConfigError } from "./errors";
import { verifySessionToken, type Session } from "./session";

/**
 * Reads the session from the request cookies inside a route handler or server
 * component. Returns `null` when there is no valid session or when auth is not
 * configured (fail-closed).
 */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    return await verifySessionToken(token);
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error("Auth is misconfigured:", error.message);
      return null;
    }
    throw error;
  }
}
