---
name: agent-testing
description: Create and maintain tests for DeepAgents tools and workflows, LangGraph state transitions, HITL, streaming, structured outputs, and file handling.
---

# Agent Testing and Evaluation

## Purpose

Test deterministic application behavior around probabilistic model behavior. Prefer stable unit and integration tests over brittle assertions about exact model wording.

## Test strategy

Use the test framework already installed in the repository. Do not add or replace a test framework without a clear reason.

Prioritize:

1. Unit tests for domain services, validators, storage adapters, and tools.
2. Graph/workflow tests for state transitions and expected outputs.
3. HITL tests for interrupt payloads and resume behavior.
4. Integration tests for LangGraph server/SDK boundaries when practical.
5. Evaluation datasets for model quality and task success where appropriate.

## Testing agent workflows

- Separate deterministic workflow logic from model-dependent behavior where possible.
- Mock external model/provider calls in unit tests.
- For integration/evaluation tests, record model/provider configuration and avoid asserting exact free-form text unless exact text is a product requirement.
- Assert structured output against schemas.
- Test tool selection and tool results at the appropriate boundary.
- Include failure paths: malformed model output, tool exceptions, provider timeouts, and invalid state.

## LangGraph-specific coverage

When relevant, test:

- Thread and checkpoint behavior.
- State updates and transitions.
- Interrupt creation and payload serialization.
- Resume with valid, invalid, and stale data.
- Streaming event handling.
- Retry/reconnect behavior.
- Compatibility of changed state fields with persisted checkpoints.

Do not fake framework behavior in a way that makes the test pass while bypassing the actual integration contract.

## Regression protection

Before changing a working feature, identify its existing observable contract and add or update a regression test. Especially protect:

- Existing interrupt/resume payloads.
- The current `resumeInterrupt` frontend integration contract.
- File-reference authorization.
- Structured output schemas.
- Public tool names and input/output shapes.

## Verification reporting

Report:

- Tests added or changed.
- Commands actually run.
- Pass/fail outcomes.
- Tests not run and the reason.
- Any behavior that remains unverified.

Never claim tests passed if they were not executed.
