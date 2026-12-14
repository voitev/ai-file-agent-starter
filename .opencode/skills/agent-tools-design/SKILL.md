---
name: agent-tools-design
description: Design, implement, validate, and test reusable tools exposed to DeepAgents, including schemas, structured results, side effects, and external integrations.
---

# Agent Tools Design

## Purpose

Create small, reliable tools that give an agent explicit capabilities without hiding application orchestration inside tool code.

## Tool design checklist

For every tool, define:

- A single clear responsibility.
- A stable, descriptive name.
- A concise description that helps the model choose it correctly.
- A validated input schema.
- A predictable output shape.
- Expected failure modes.
- Whether it has side effects.
- Whether it is idempotent.
- Required permissions and external dependencies.
- Which dependencies are injected through ports and which settings are policy.

## Implementation rules

- Use the tool API supported by the installed DeepAgents/LangChain package versions. Verify TypeScript signatures before coding.
- Use the project's existing schema validation library, typically Zod when already installed.
- Validate all model-provided arguments. Never trust the model to follow the schema perfectly.
- Keep tools focused; compose tools at the agent/workflow level rather than building a monolithic do-everything tool.
- Return concise, structured, serializable results.
- Do not return secrets, large raw provider responses, internal filesystem details, or irrelevant metadata.
- Keep business rules in domain/application services when they must also be used outside the agent.
- Keep provider-specific code behind adapters when more than one provider or future replacement is realistic.
- Do not let a tool bypass authorization merely because the agent requested the action.

## Portable tools (required pattern)

Any tool that may be reused outside this repository must follow the factory +
ports + composition root pattern:

- Keep the portable implementation in `src/tools/<name>.tool.ts` as
  `create<Name>Tool(deps, overrides)`. It may import external packages, Zod,
  `src/tools/ports.ts`, and pure helper modules colocated in `src/tools/`
  (for example `audio-format.ts`, `page-range.ts`, `pdf-format.ts`,
  `chat-attachments.ts`). Helpers must not read `process.env` or perform I/O.
  The tool must not import `src/models/models.ts` or application adapters from
  `src/lib/` or `src/services/`.
- Keep the application wiring in `src/tools/<name>.ts`. This composition root
  reads environment variables, injects models and adapters, and exports the
  ready tool instance used by agents.
- Define every application dependency as a port in `src/tools/ports.ts` (for
  example `AttachmentReader`, `VisionModelFactory`, `Transcriber`,
  `PdfExtractor`). Ports describe what the tool needs, never how the
  application implements it.
- Split settings into three layers:
  - dependencies: injected objects or factories;
  - policy: typed settings with safe defaults (limits, timeouts, prompts,
    tool name);
  - per-call input: validated Zod schema controlled by the model.
- Read environment variables only at the composition root. Validate or parse
  them there; never let a portable tool or the model change limits.
- Keep exceptions and result contracts stable and shared through ports.
- Test portable tools with fake ports. Tests must not require environment
  variables, network access, or real model providers.

Reference implementations: `src/tools/fetch_image.tool.ts`,
`src/tools/fetch_audio.tool.ts`, `src/tools/fetch_pdf.tool.ts` and
`src/tools/fetch_text.tool.ts` (portable factories), their sibling
`fetch_image.ts` / `fetch_audio.ts` / `fetch_pdf.ts` / `fetch_text.ts`
composition roots, `src/tools/ports.ts` (contracts), and
`src/tools/attachment-reader.ts` (HTTP adapter).

## Side effects and safety

- Clearly identify read-only versus mutating tools.
- Require explicit user approval for consequential actions when the product workflow requires it.
- For operations that may be retried, use idempotency keys or equivalent safeguards where appropriate.
- Validate ownership and access for thread, user, file, and resource identifiers.
- Use least-privilege credentials and narrow scopes.
- Never construct shell commands from model-generated strings without safe argument handling and an explicit need.

## Structured outputs

- Define one canonical schema for each application-facing structured result.
- Validate outputs before returning or persisting them.
- Distinguish model-generated content from server-verified metadata.
- Do not claim a file or external action succeeded until the underlying operation reports success.
- Keep output contracts stable and document breaking changes.

## Testing

Test valid input, invalid input, expected domain failures, provider failures, authorization failures, and side-effect behavior. Include tests for duplicate invocation when a tool mutates state.

## References

- https://docs.langchain.com/oss/javascript/langchain/tools
- https://docs.langchain.com/oss/javascript/deepagents/overview
- https://zod.dev/
