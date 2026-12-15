import { beforeEach, describe, expect, it } from "vitest";
import {
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
  LOGIN_RATE_LIMIT_WINDOW_MS,
} from "./constants";
import {
  clearLoginFailures,
  isLoginRateLimited,
  recordLoginFailure,
  resetLoginRateLimits,
} from "./rate-limit";

describe("login rate limiter", () => {
  beforeEach(() => {
    resetLoginRateLimits();
  });

  it("is not limited before any failure", () => {
    expect(isLoginRateLimited("dev@test.com")).toBe(false);
  });

  it("limits an email after the configured number of failures", () => {
    const now = 1_000_000;

    for (
      let attempt = 0;
      attempt < LOGIN_RATE_LIMIT_MAX_ATTEMPTS;
      attempt += 1
    ) {
      expect(isLoginRateLimited("dev@test.com", now)).toBe(false);
      recordLoginFailure("dev@test.com", now);
    }

    expect(isLoginRateLimited("dev@test.com", now)).toBe(true);
  });

  it("treats the email case-insensitively", () => {
    const now = 1_000_000;

    for (
      let attempt = 0;
      attempt < LOGIN_RATE_LIMIT_MAX_ATTEMPTS;
      attempt += 1
    ) {
      recordLoginFailure("Dev@Test.com", now);
    }

    expect(isLoginRateLimited("dev@test.com", now)).toBe(true);
  });

  it("frees the email once the window has passed", () => {
    const now = 1_000_000;

    for (
      let attempt = 0;
      attempt < LOGIN_RATE_LIMIT_MAX_ATTEMPTS;
      attempt += 1
    ) {
      recordLoginFailure("dev@test.com", now);
    }

    expect(isLoginRateLimited("dev@test.com", now)).toBe(true);
    expect(
      isLoginRateLimited("dev@test.com", now + LOGIN_RATE_LIMIT_WINDOW_MS)
    ).toBe(false);
  });

  it("clears failures after a successful login", () => {
    const now = 1_000_000;

    recordLoginFailure("dev@test.com", now);
    clearLoginFailures("dev@test.com");

    expect(isLoginRateLimited("dev@test.com", now)).toBe(false);
  });
});
