import bcrypt from "bcryptjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAuthConfig, verifyDemoPassword } from "./config";
import { AuthConfigError } from "./errors";

const DEMO_PASSWORD = "correct horse battery staple";

describe("getAuthConfig", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("throws when ALLOWED_EMAILS is missing", () => {
    vi.stubEnv("ALLOWED_EMAILS", "");
    vi.stubEnv("DEMO_PASSWORD_HASH", "$2b$04$whatever");

    expect(() => getAuthConfig()).toThrow(AuthConfigError);
  });

  it("throws when DEMO_PASSWORD_HASH is missing", () => {
    vi.stubEnv("ALLOWED_EMAILS", "dev@test.com");
    vi.stubEnv("DEMO_PASSWORD_HASH", "");

    expect(() => getAuthConfig()).toThrow(AuthConfigError);
  });

  it("returns the normalized allowlist and the hash", () => {
    vi.stubEnv("ALLOWED_EMAILS", "Dev@Test.com,test@test.com");
    vi.stubEnv("DEMO_PASSWORD_HASH", "$2b$04$whatever");

    expect(getAuthConfig()).toEqual({
      allowedEmails: ["dev@test.com", "test@test.com"],
      passwordHash: "$2b$04$whatever",
    });
  });

  it("unescapes \\$ in a hash from a .env file", () => {
    vi.stubEnv("ALLOWED_EMAILS", "dev@test.com");
    vi.stubEnv("DEMO_PASSWORD_HASH", "\\$2b\\$04\\$whatever");

    expect(getAuthConfig().passwordHash).toBe("$2b$04$whatever");
  });
});

describe("verifyDemoPassword", () => {
  it("accepts the matching password", async () => {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 4);
    await expect(verifyDemoPassword(DEMO_PASSWORD, hash)).resolves.toBe(true);
  });

  it("rejects a different password", async () => {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 4);
    await expect(verifyDemoPassword("wrong password", hash)).resolves.toBe(
      false
    );
  });

  it("treats a malformed hash as a mismatch", async () => {
    await expect(verifyDemoPassword(DEMO_PASSWORD, "not-a-hash")).resolves.toBe(
      false
    );
  });
});
