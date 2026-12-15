---
name: documentation-research
description: Verify current APIs and implementation details for DeepAgents, LangGraph, LangGraph SDK, TypeScript libraries, and provider integrations before coding.
---

# Documentation Research

## Purpose

Reduce API hallucinations and version mismatches by grounding implementation decisions in authoritative documentation and the installed codebase.

## Source priority

Use sources in this order:

1. Installed package TypeScript declarations and source for the exact version in the lockfile.
2. Official documentation for the relevant JavaScript/TypeScript package.
3. Official repository examples and tests matching the installed version.
4. Release notes and migration guides for the relevant version range.
5. Community articles only for supplementary context, never as sole evidence for a critical API decision.

## Research workflow

1. Identify the exact package and installed version.
2. Search the official docs for the relevant concept.
3. Verify the documented API in installed `.d.ts` declarations or source.
4. Check whether the example is TypeScript/JavaScript or Python.
5. Check whether the example targets the same major API generation.
6. Record important assumptions and unresolved differences.
7. Only then propose or implement the change.

## Documentation tools

- Use Context7 MCP when available and useful for retrieving current library documentation.
- Use official GitHub repositories to inspect source, examples, tests, and release history.
- Do not assume MCP documentation content is automatically version-matched; compare it with the installed package.
- If network access or documentation retrieval is unavailable, say so and rely only on local evidence.

## Required behavior

- Never invent method names, import paths, config keys, event types, or package capabilities.
- Never translate a Python API into TypeScript by guesswork.
- Distinguish verified facts from inference.
- Cite or link the documentation/source used in technical explanations when practical.
- If official docs and installed types disagree, report the mismatch rather than silently choosing one.
- Do not upgrade dependencies just to match an example. Treat upgrades as a separate change with explicit impact analysis.

## Useful official sources

- DeepAgents JavaScript: https://docs.langchain.com/oss/javascript/deepagents/overview
- LangGraph JavaScript: https://docs.langchain.com/oss/javascript/langgraph/overview
- LangGraph JS SDK: https://docs.langchain.com/langgraph-platform/js-sdk
- LangChain JS: https://docs.langchain.com/oss/javascript/langchain/overview
- Zod: https://zod.dev/
- OpenCode Skills: https://opencode.ai/docs/skills
