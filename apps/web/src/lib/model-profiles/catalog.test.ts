import { describe, expect, it } from "vitest";

import {
  envProfileCatalogSource,
  loadEnvProfileCatalog,
  parseProfileIds,
} from "./catalog";

describe("parseProfileIds", () => {
  it("returns an empty list for missing, empty or whitespace-only values", () => {
    expect(parseProfileIds(undefined)).toEqual([]);
    expect(parseProfileIds("")).toEqual([]);
    expect(parseProfileIds("   ,  \t ")).toEqual([]);
  });

  it("trims outer whitespace and drops empty entries", () => {
    expect(parseProfileIds("default, example, , extra")).toEqual([
      "default",
      "example",
      "extra",
    ]);
    expect(parseProfileIds("default,")).toEqual(["default"]);
  });

  it("dedupes while preserving first-seen order and keeps ids verbatim", () => {
    expect(parseProfileIds("example, default, example,default")).toEqual([
      "example",
      "default",
    ]);
    expect(parseProfileIds("my profile,other")).toEqual([
      "my profile",
      "other",
    ]);
  });
});

describe("loadEnvProfileCatalog", () => {
  it("builds the same catalog synchronously from an injected env", () => {
    expect(
      loadEnvProfileCatalog({
        NEXT_PUBLIC_AGENT_MODEL_PROFILES: "default, example,default",
      })
    ).toEqual({
      schemaVersion: 1,
      profiles: [{ id: "default" }, { id: "example" }],
    });
  });
});

describe("envProfileCatalogSource", () => {
  it("returns an empty catalog when env is missing or blank", async () => {
    const source = envProfileCatalogSource({});
    expect(await source.load()).toEqual({
      schemaVersion: 1,
      profiles: [],
    });
    expect(
      await envProfileCatalogSource({
        NEXT_PUBLIC_AGENT_MODEL_PROFILES: " \t ",
      }).load()
    ).toEqual({ schemaVersion: 1, profiles: [] });
  });

  it("maps ids in order with schemaVersion 1 and no models", async () => {
    const catalog = await envProfileCatalogSource({
      NEXT_PUBLIC_AGENT_MODEL_PROFILES: "default, example",
    }).load();

    expect(catalog).toEqual({
      schemaVersion: 1,
      profiles: [{ id: "default" }, { id: "example" }],
    });
    expect(catalog.models).toBeUndefined();
  });

  it("resolves asynchronously and accepts an abort signal", async () => {
    const source = envProfileCatalogSource({
      NEXT_PUBLIC_AGENT_MODEL_PROFILES: "default",
    });
    const controller = new AbortController();
    await expect(source.load(controller.signal)).resolves.toEqual({
      schemaVersion: 1,
      profiles: [{ id: "default" }],
    });
  });
});
