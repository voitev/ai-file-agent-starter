/**
 * Raised when the auth environment is incomplete or invalid. Callers treat it
 * as a fail-closed condition: without a usable configuration nobody is
 * authenticated and the login route reports a configuration error.
 */
export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthConfigError";
  }
}
