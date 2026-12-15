import { ChatOpenRouter } from "@langchain/openrouter";

function readModelName(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

/** Chat model used by the demo agent. Override with AGENT_MODEL. */
export const model = new ChatOpenRouter({
  model: readModelName("AGENT_MODEL", "deepseek/deepseek-v4.1-flash-1017"),
  temperature: 0,
  modelKwargs: {
    provider: {
      sort: "price",
    },
  },
});
