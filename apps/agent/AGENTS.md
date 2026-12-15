# Project Instructions

## Project purpose

Build a reusable TypeScript AI-agent backend using DeepAgents and LangGraph, developed and tested locally with LangGraph Dev. The broader application includes a reusable Next.js chat UI, but agent runtime/business logic must remain decoupled from frontend implementation.

## Technology direction

- TypeScript.
- DeepAgents for agent construction and capabilities.
- LangGraph and LangGraph server for graph runtime, state, persistence, streaming, interrupts, and execution lifecycle.
- LangGraph SDK for communicating with the server from application/client components.
- LangGraph Dev as the primary local development and testing environment.
- Zod or the validation library already present in the repository for schemas.
- Local filesystem storage during development where appropriate, behind an adapter that can later support Supabase Storage or another provider.

Do not assume package versions, exact APIs, scripts, directory names, or dependencies. Inspect the repository and lockfile first.

## Architecture principles

Keep these concerns separate:

- Agent construction, prompts, middleware, and runtime configuration.
- Tools and external integrations.
- Agent skills and supporting documentation.
- State, persistence, and workflow management.
- File storage, file references, and agent file access.
- LangGraph server/runtime configuration.
- SDK communication.
- Frontend chat UI.
- Application-specific business logic.

Prefer native DeepAgents and LangGraph capabilities. Do not build custom orchestration when a native API already satisfies the requirement.

Tools intended for reuse must follow the factory + ports + composition root pattern documented in `.opencode/skills/agent-tools-design/SKILL.md`. Portable tool implementations must not read `process.env` or import models and adapters directly; inject those dependencies from a composition root.

## Existing product requirements

The system should support:

- Streaming responses and agent execution state.
- Tool activity visibility.
- Threads and conversation management.
- Human-in-the-loop approvals.
- Editable structured data.
- File attachments and controlled agent access.
- Structured outputs.
- Extensible and reusable tools and workflows.

The frontend chat UI should remain reusable across different agents and Next.js applications.

## Existing HITL contract

The current frontend resumes an interrupt using:

```ts
stream.submit(null, { command: { resume: value } })
```

The resume logic is encapsulated in `resumeInterrupt`. The edited approval data currently uses the `editedAction` field.

Preserve this implementation unless there is a clear technical reason to change it and the installed SDK documentation verifies the alternative. Approval UI must be driven by interrupt payloads rather than hardcoded to one workflow.

## File handling requirements

- Keep upload transport separate from agent business logic.
- Use file references/metadata or controlled access rather than exposing frontend upload details to the agent.
- Restrict agent access to a dedicated workspace or explicitly authorized file scope.
- Do not expose the project root, source code, `.env` files, or arbitrary host paths.
- Use a local adapter for development if appropriate.
- Keep the design replaceable with Supabase Storage or another provider.
- Validate ownership and authorization on every file operation.

## Development workflow

For every task:

1. Understand the requested behavior and acceptance criteria.
2. Inspect the existing code, project structure, dependencies, and relevant documentation.
3. Identify existing contracts and working behavior that must be preserved.
4. Verify APIs against installed TypeScript package versions and official documentation.
5. Propose the smallest implementation that solves the task.
6. Implement incrementally; avoid unrelated refactoring.
7. Add or update tests for changed behavior.
8. Run the repository's actual typecheck, lint, and focused tests where available.
9. Update documentation when architecture, configuration, contracts, or workflows change.
10. Summarize changes, verification, and remaining risks.

## Coding rules

- Use TypeScript throughout.
- Prefer strict, explicit types; avoid `any`.
- Validate untrusted inputs at boundaries.
- Keep tool inputs and outputs structured and serializable.
- Keep comments in English.
- Do not add dependencies without a concrete benefit.
- Do not change package managers or lockfiles without explicit approval.
- Do not invent commands; inspect `package.json` scripts first.
- Do not claim a command or test passed unless it was actually run.
- Do not silently change environment variable names, public tool contracts, graph identifiers, or persisted state schemas.
- Explain trade-offs for significant architectural changes.

## OpenCode Skills

Use the project skills under `.opencode/skills/` when relevant:

- `deepagents-architecture`
- `langgraph-typescript`
- `langgraph-hitl`
- `typescript-backend`
- `agent-tools-design`
- `agent-file-management`
- `agent-testing`
- `documentation-research`

Skills provide task-specific workflows. This file provides the persistent project-wide constraints.
