import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getServiceToken,
  hasValidServiceToken,
  isValidServiceToken,
} from "./service-token";

describe("isValidServiceToken", () => {
  it("accepts equal tokens", () => {
    expect(isValidServiceToken("token-value", "token-value")).toBe(true);
  });

  it("rejects different tokens of equal length", () => {
    expect(isValidServiceToken("token-value", "token-valuf")).toBe(false);
  });

  it("rejects tokens of different length", () => {
    expect(isValidServiceToken("short", "a-much-longer-token")).toBe(false);
  });

  it("rejects empty or missing values on either side", () => {
    expect(isValidServiceToken("", "token")).toBe(false);
    expect(isValidServiceToken("token", "")).toBe(false);
    expect(isValidServiceToken(null, "token")).toBe(false);
    expect(isValidServiceToken("token", null)).toBe(false);
  });
});

describe("getServiceToken / hasValidServiceToken", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when the env is unset or blank", () => {
    vi.stubEnv("AGENT_FILE_SERVICE_TOKEN", "");
    expect(getServiceToken()).toBeNull();
  });

  it("matches the request header against the configured token", () => {
    vi.stubEnv("AGENT_FILE_SERVICE_TOKEN", "shared-secret");

    expect(
      hasValidServiceToken({
        get: (name) =>
          name === "x-agent-service-token" ? "shared-secret" : null,
      })
    ).toBe(true);

    expect(
      hasValidServiceToken({
        get: () => "wrong-secret",
      })
    ).toBe(false);
  });

  it("fails closed when no token is configured", () => {
    vi.stubEnv("AGENT_FILE_SERVICE_TOKEN", "");

    expect(
      hasValidServiceToken({
        get: () => "",
      })
    ).toBe(false);
  });
});
