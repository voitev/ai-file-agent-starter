import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatOpenRouter } from "@langchain/openrouter";

function readModelName(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

/** Chat model used by the agent graphs. Override with AGENT_MODEL. */
export const model = new ChatOpenRouter({
  model: readModelName("AGENT_MODEL", "deepseek/deepseek-v4.1-flash-1017"),
  temperature: 0,
  modelKwargs: {
    provider: {
      sort: "price",
    },
  },
});

/** Model used for structured output. Override with STRUCTURED_MODEL. */
export const structured_model = new ChatOpenRouter({
  model: readModelName("STRUCTURED_MODEL", "openai/gpt-oss-20b"),
  temperature: 0,
  apiKey: process.env.OPENROUTER_API_KEY,
});

/**
 * Vision model used by the fetch_image tool.
 *
 * VISION_MODEL is required configuration and is validated lazily so graphs can
 * still start when the tool is registered but never called.
 */
export function getVisionModel(): BaseChatModel {
  const visionModel = process.env.VISION_MODEL?.trim();
  if (!visionModel) {
    throw new Error("VISION_MODEL is not configured.");
  }

  return new ChatOpenRouter({
    model: visionModel,
    temperature: 0,
  });
}
