import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatOpenRouter } from "@langchain/openrouter";

describe("models", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses the default model ids when the environment is empty", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("AGENT_MODEL", "");
    vi.stubEnv("STRUCTURED_MODEL", "");
    vi.resetModules();

    const { model, structured_model } = await import("./models.js");

    expect(model.model).toBe("deepseek/deepseek-v4.1-flash-1017");
    expect(structured_model.model).toBe("openai/gpt-oss-20b");
  });

  it("reads model ids from the environment", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("AGENT_MODEL", "test/agent-model");
    vi.stubEnv("STRUCTURED_MODEL", "test/structured-model");
    vi.stubEnv("VISION_MODEL", "test/vision-model");
    vi.resetModules();

    const { model, structured_model, getVisionModel } = await import(
      "./models.js"
    );

    expect(model.model).toBe("test/agent-model");
    expect(structured_model.model).toBe("test/structured-model");
    expect((getVisionModel() as ChatOpenRouter).model).toBe("test/vision-model");
  });

  it("requires VISION_MODEL when the vision model is requested", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("VISION_MODEL", "");
    vi.resetModules();

    const { getVisionModel } = await import("./models.js");

    expect(() => getVisionModel()).toThrow("VISION_MODEL is not configured.");
  });
});
