---
name: langgraph-typescript
description: Implement and debug LangGraph TypeScript graphs, LangGraph server integration, SDK usage, threads, streaming, state, and local LangGraph Dev workflows.
---

# LangGraph TypeScript

## Purpose

Build against the actual TypeScript LangGraph runtime and SDK versions in this repository.

## First inspect

Before coding, inspect:

- `package.json` and the lockfile.
- Installed versions of `@langchain/langgraph`, `@langchain/langgraph-sdk`, and `deepagents`.
- `langgraph.json` or the repository's equivalent LangGraph configuration.
- Existing graph exports, server setup, and client calls.
- Existing streaming and thread lifecycle code.

Do not assume package names, export paths, method signatures, or configuration options from memory.

## API verification

1. Prefer current official LangGraph JavaScript/TypeScript documentation.
2. Confirm signatures against installed `.d.ts` files and package source.
3. Check examples for the same major/minor API generation where possible.
4. Treat Python documentation as conceptual only unless a matching TypeScript API is confirmed.
5. If sources disagree, state the discrepancy and follow the installed version unless an upgrade is explicitly requested.

## Implementation principles

- Use LangGraph's native graph, state, checkpointing, thread, streaming, interrupt, and resume facilities where applicable.
- Keep graph/runtime code on the backend and SDK client communication in the appropriate client/integration layer.
- Distinguish the LangGraph server runtime from the LangGraph SDK: the SDK communicates with a server; it does not replace graph definition or server execution.
- Keep state schemas explicit and stable. Consider persisted checkpoint compatibility before changing state fields.
- Handle streaming events according to the installed SDK's documented event model. Do not infer event types from UI behavior.
- Keep thread IDs, assistant/graph identifiers, and run configuration explicit at integration boundaries.
- Avoid custom polling or event protocols when the SDK already provides the required capability.

## Local development

- Use the repository's existing LangGraph Dev configuration and scripts.
- Do not invent start commands. Read `package.json` scripts and project docs first.
- When changing graph exports or configuration, verify that the local LangGraph development server can discover and load the graph if the environment permits.
- Keep local-only configuration and secrets out of committed files.

## Verification checklist

- TypeScript typecheck or equivalent.
- Lint on changed files or the repository's configured lint command.
- Focused graph/runtime tests.
- Local LangGraph Dev startup/load check when relevant and available.
- A short manual or automated check of the affected streaming/thread behavior.

## References

- https://docs.langchain.com/oss/javascript/langgraph/overview
- https://docs.langchain.com/oss/javascript/langgraph/streaming
- https://docs.langchain.com/oss/javascript/langgraph/persistence
- https://docs.langchain.com/langgraph-platform/local-server
- https://github.com/langchain-ai/langgraphjs
