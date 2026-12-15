import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthConfigError } from "./errors";
import {
  createSessionToken,
  getAuthSecret,
  sessionCookieOptions,
  TOKEN_AUDIENCE,
  TOKEN_ISSUER,
  verifySessionToken,
} from "./session";

const SECRET = "test-secret-with-at-least-32-characters";

describe("getAuthSecret", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("throws when AUTH_SECRET is missing", () => {
    vi.stubEnv("AUTH_SECRET", "");
    expect(() => getAuthSecret()).toThrow(AuthConfigError);
  });

  it("throws when AUTH_SECRET is too short", () => {
    vi.stubEnv("AUTH_SECRET", "short");
    expect(() => getAuthSecret()).toThrow(AuthConfigError);
  });
});

describe("session tokens", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("round-trips the email", async () => {
    const token = await createSessionToken("dev@test.com");
    await expect(verifySessionToken(token)).resolves.toEqual({
      email: "dev@test.com",
    });
  });

  it("returns null for a missing token", async () => {
    await expect(verifySessionToken(undefined)).resolves.toBeNull();
    await expect(verifySessionToken("")).resolves.toBeNull();
  });

  it("returns null for a malformed token", async () => {
    await expect(verifySessionToken("not-a-jwt")).resolves.toBeNull();
  });

  it("returns null for a token signed with another secret", async () => {
    const foreign = await new SignJWT({ email: "dev@test.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("another-secret-with-at-least-32-chars"));

    await expect(verifySessionToken(foreign)).resolves.toBeNull();
  });

  it("returns null for an expired token", async () => {
    const expired = await new SignJWT({ email: "dev@test.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 120)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(SECRET));

    await expect(verifySessionToken(expired)).resolves.toBeNull();
  });

  it("returns null for a token without an email claim", async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));

    await expect(verifySessionToken(token)).resolves.toBeNull();
  });
});

describe("sessionCookieOptions", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is httpOnly, Lax, and path-scoped with a 7 day lifetime", () => {
    const options = sessionCookieOptions();

    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
    expect(options.maxAge).toBe(60 * 60 * 24 * 7);
  });

  it("marks the cookie Secure only in production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(sessionCookieOptions().secure).toBe(false);

    vi.stubEnv("NODE_ENV", "production");
    expect(sessionCookieOptions().secure).toBe(true);
  });
});
