import { describe, expect, it } from "vitest";
import {
  isAllowedEmail,
  isValidEmailFormat,
  normalizeEmail,
  parseAllowedEmails,
} from "./email";

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Dev@Test.COM ")).toBe("dev@test.com");
  });
});

describe("parseAllowedEmails", () => {
  it("splits, normalizes, and drops blanks and duplicates", () => {
    expect(
      parseAllowedEmails(" dev@test.com , test@test.com,,DEV@test.com ")
    ).toEqual(["dev@test.com", "test@test.com"]);
  });

  it("returns an empty list when unset or blank", () => {
    expect(parseAllowedEmails(undefined)).toEqual([]);
    expect(parseAllowedEmails(" , ")).toEqual([]);
  });
});

describe("isValidEmailFormat", () => {
  it("accepts a simple address and rejects junk", () => {
    expect(isValidEmailFormat("dev@test.com")).toBe(true);
    expect(isValidEmailFormat("dev@")).toBe(false);
    expect(isValidEmailFormat("dev test@example.com")).toBe(false);
  });
});

describe("isAllowedEmail", () => {
  const allowed = ["dev@test.com", "test@test.com"];

  it("matches case-insensitively", () => {
    expect(isAllowedEmail("DEV@test.com", allowed)).toBe(true);
    expect(isAllowedEmail("  test@test.com ", allowed)).toBe(true);
  });

  it("rejects addresses outside the allowlist", () => {
    expect(isAllowedEmail("other@test.com", allowed)).toBe(false);
    expect(isAllowedEmail("", allowed)).toBe(false);
  });
});
