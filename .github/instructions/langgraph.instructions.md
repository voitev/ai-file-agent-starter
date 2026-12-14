---
applyTo: "**/*"
---

# LangGraph-specific guidance

- Before modifying a graph, map the affected path: state definition, relevant nodes, outgoing edges/conditional routes, tool calls, persistence/checkpointing, and tests.
- Preserve graph semantics. Do not unintentionally change state keys, reducer behavior, routing conditions, retry behavior, interrupt points, streaming events, or checkpoint compatibility.
- For new or changed nodes, define expected input state, output updates, side effects, failure behavior, and tests.
- For graph-invoked tools, inspect the actual schema and runtime contract. Validate arguments and handle errors, timeouts, and unexpected response shapes.
- Keep model/tool selection and prompt changes explicit. Do not silently switch model providers or alter generation settings.
- For persistence/checkpoint changes, identify compatibility and migration implications before implementation. Never run migrations against shared or production data without approval.
- Test changed node behavior and the relevant graph path, including routing or interruption where applicable.
- Use the connected LangChain MCP to confirm version-sensitive APIs when relevant; match installed dependency versions.