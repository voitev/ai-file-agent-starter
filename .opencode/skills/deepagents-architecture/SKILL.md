---
name: deepagents-architecture
description: Design, inspect, and extend the TypeScript DeepAgents backend. Use when changing agent construction, middleware, backends, subagents, filesystem access, or the separation of agent concerns.
---

# DeepAgents Architecture

## Purpose

Apply the official DeepAgents architecture to this TypeScript application. Prefer native DeepAgents and LangGraph capabilities over custom orchestration.

## Required workflow

1. Inspect the repository before proposing or editing code.
2. Read the root `AGENTS.md`, relevant package manifests, LangGraph configuration, and nearby implementation.
3. Identify the installed versions of `deepagents`, LangGraph packages, and related dependencies.
4. Verify the exact TypeScript API against the installed package types/source and current official documentation.
5. Describe the smallest viable change and its impact on existing behavior.
6. Implement incrementally and run focused checks.

## Architecture boundaries

Keep these concerns separate:

- Agent construction and configuration.
- System prompts and agent instructions.
- Middleware and runtime behavior.
- Tools and external integrations.
- Agent skills and supporting knowledge.
- State, persistence, and workflow lifecycle.
- Filesystem access and file-storage adapters.
- LangGraph server configuration and SDK communication.
- Frontend chat presentation and application-specific business logic.

Do not move frontend concerns into the agent runtime. Do not make the reusable chat UI depend on one agent's domain model.

## DeepAgents-specific rules

- Use the installed TypeScript DeepAgents APIs. Never assume Python examples are directly portable.
- Prefer the framework's native agent, middleware, backend, subagent, and persistence mechanisms when they meet the requirement.
- Do not introduce a custom orchestration layer merely to wrap functionality already provided by DeepAgents or LangGraph.
- Treat filesystem/backend configuration as a security boundary. Grant the agent only the access required for its task.
- Keep tools focused, typed, reusable, and independently testable.
- Keep domain-specific instructions in agent skills or prompts rather than embedding large policy text in tool implementations.
- Make structured output contracts explicit and validate them at boundaries.

## Change safety

- Preserve working behavior unless the task explicitly requires changing it.
- Avoid broad refactors, speculative abstractions, and dependency additions.
- Do not rename public tools, state fields, graph identifiers, or configuration keys without checking all call sites and persisted-data implications.
- Explain migration or compatibility implications before changing persisted state or public contracts.
- Never expose secrets, unrestricted project-root filesystem access, or internal source files to an agent by default.

## Deliverable

For architectural changes, report:

1. Current design discovered.
2. Proposed change and why native framework features are or are not sufficient.
3. Files and contracts affected.
4. Risks and compatibility considerations.
5. Verification performed and anything not verified.

## References

Use the official TypeScript documentation and installed package declarations. Start with:

- https://docs.langchain.com/oss/javascript/deepagents/overview
- https://docs.langchain.com/oss/javascript/langgraph/overview
- https://reference.langchain.com/javascript/
- https://github.com/langchain-ai/deepagentsjs
