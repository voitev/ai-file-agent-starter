---
name: typescript-backend
description: Implement maintainable TypeScript backend code, typed boundaries, validation, error handling, async flows, and modular application layers.
---

# TypeScript Backend Engineering

## Purpose

Produce maintainable, strongly typed backend code consistent with the repository's conventions and installed toolchain.

## Repository-first workflow

- Inspect `package.json`, lockfile, `tsconfig`, lint/test configuration, and neighboring modules.
- Follow the repository's package manager and existing scripts. Do not switch package managers or regenerate a different lockfile without explicit approval.
- Reuse established patterns before introducing a new abstraction.
- Check the TypeScript version and compiler options before relying on language features.

## Type safety

- Avoid `any`. Prefer `unknown` at untrusted boundaries and narrow it with validation.
- Avoid unsafe type assertions unless justified by a verified invariant.
- Model domain states explicitly with discriminated unions where useful.
- Keep public function and tool contracts explicit.
- Do not duplicate types when a canonical schema/type already exists.
- Infer types from Zod schemas where that is the project's established approach.

## Validation and errors

- Validate external input at trust boundaries: HTTP/API input, tool arguments, uploaded-file metadata, storage responses, and resumed HITL payloads.
- Use the validation library already installed in the project; do not add another one without a concrete need.
- Return actionable, safe errors. Do not leak secrets, stack traces, internal paths, or provider credentials to clients.
- Distinguish validation errors, expected domain failures, provider failures, and unexpected programming errors.
- Preserve original error causes where supported by the project's conventions.

## Async and resource handling

- Await asynchronous work deliberately; do not fire-and-forget operations that affect correctness.
- Handle cancellation/timeouts where supported and relevant.
- Avoid unbounded concurrency for model calls, file operations, or external services.
- Make retries explicit and safe. Do not automatically retry non-idempotent side effects.
- Close or release resources according to the library's documented lifecycle.

## Modularity

Keep responsibilities separated: domain logic, application services, provider adapters, agent tools, storage adapters, and transport/server integration. Do not create layers that merely forward calls without adding a meaningful boundary.

## Code quality

- Keep functions focused and names descriptive.
- Keep comments in English and explain why, not what obvious code does.
- Do not add dependencies for trivial functionality.
- Do not silently change environment variable names or runtime configuration.
- Update tests and relevant documentation when contracts change.

## Verification

Run the narrowest relevant checks first, then broader checks when practical. Use actual repository scripts; never invent command names. Report commands that could not be run and why.
