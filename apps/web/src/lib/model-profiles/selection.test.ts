import { describe, expect, it } from "vitest";

import {
  DEFAULT_PROFILE_SELECTION,
  SERVER_DEFAULT_LABEL,
  getProfileLabel,
  selectionToSubmitContext,
} from "./selection";
import type { ModelProfileCatalog, ProfileSelection } from "./types";

const catalog: ModelProfileCatalog = {
  schemaVersion: 1,
  profiles: [
    { id: "default", label: "Balanced" },
    { id: "example", description: "Example profile" },
  ],
};

const named = (profileId: string): ProfileSelection => ({
  kind: "named",
  profileId,
});

describe("selectionToSubmitContext", () => {
  it("sends no context for the server default or an omitted selection", () => {
    expect(selectionToSubmitContext(DEFAULT_PROFILE_SELECTION)).toBeUndefined();
    expect(selectionToSubmitContext(undefined)).toBeUndefined();
  });

  it("maps a named selection to the exact requestedProfile", () => {
    expect(selectionToSubmitContext(named("example"))).toEqual({
      requestedProfile: "example",
    });
    expect(selectionToSubmitContext(named(" default "))).toEqual({
      requestedProfile: "default",
    });
  });

  it("defensively drops an empty or whitespace id", () => {
    expect(selectionToSubmitContext(named(""))).toBeUndefined();
    expect(selectionToSubmitContext(named("   "))).toBeUndefined();
  });

  it("maps each selection independently when switching", () => {
    expect(selectionToSubmitContext(DEFAULT_PROFILE_SELECTION)).toBeUndefined();
    expect(selectionToSubmitContext(named("example"))).toEqual({
      requestedProfile: "example",
    });
    expect(selectionToSubmitContext(DEFAULT_PROFILE_SELECTION)).toBeUndefined();
  });
});

describe("getProfileLabel", () => {
  it("labels the server default and an omitted selection", () => {
    expect(getProfileLabel(DEFAULT_PROFILE_SELECTION, catalog)).toBe(
      SERVER_DEFAULT_LABEL
    );
    expect(getProfileLabel(undefined, catalog)).toBe(SERVER_DEFAULT_LABEL);
  });

  it("prefers a profile label, then the id", () => {
    expect(getProfileLabel(named("default"), catalog)).toBe("Balanced");
    expect(getProfileLabel(named("example"), catalog)).toBe("example");
  });

  it("falls back to the raw id for an unknown profile", () => {
    expect(getProfileLabel(named("nope"), catalog)).toBe("nope");
  });
});
