---
name: langgraph-hitl
description: Implement, debug, or extend approval workflows using LangGraph interrupts and resume. Use for user approvals, editable payloads, pause/resume behavior, and interrupt-aware chat UI contracts.
---

# LangGraph Human in the Loop

## Purpose

Implement durable human-in-the-loop workflows using native LangGraph interrupt and resume mechanisms.

## Existing project contract

The current frontend already resumes an interrupt using:

```ts
stream.submit(null, { command: { resume: value } })
```

The resume logic is encapsulated in `resumeInterrupt`, and the edited approval payload currently uses the `editedAction` field.

Preserve this working implementation unless the task explicitly requires a change and the installed SDK documentation confirms the replacement.

The approval UI is intended to be generic: it should be driven by the interrupt payload, not hardcoded to one workflow.

## Required workflow

1. Trace the complete path: agent/tool or graph node -> interrupt payload -> server stream -> frontend detection -> editable UI -> resume command -> resumed execution.
2. Inspect current installed LangGraph and SDK versions.
3. Verify interrupt/resume behavior against TypeScript documentation and installed types.
4. Identify the payload contract and all producers/consumers before editing it.
5. Make the smallest change and add regression coverage for both pause and resume.

## Design rules

- Use native LangGraph interrupts and resume APIs; do not simulate pauses with ad-hoc flags or client-side timers.
- Treat interrupt payloads as versioned application contracts.
- Keep payloads serializable and explicit. Include only the data required to render the approval and resume execution.
- Separate proposed data from user-edited data when the workflow needs both.
- Validate resumed input at the backend boundary; frontend validation is not sufficient.
- Make approval, rejection, and edit semantics explicit. Do not assume that every interrupt is an approval.
- Ensure the UI can render supported interrupt types from payload data rather than workflow-specific conditionals scattered through the chat.
- Consider duplicate submissions, reconnects, refreshes, and retry behavior.
- Do not assume an interrupted run can be resumed without the required thread/checkpoint context.
- Avoid side effects before an interrupt if the operation must wait for approval. For side effects that may be retried, design idempotency deliberately.

## Testing scenarios

At minimum, cover:

1. The workflow reaches the expected interrupt.
2. The payload contains the expected serializable fields.
3. The client detects and displays the interrupt.
4. The user can edit the supported fields.
5. The submitted resume value reaches the backend unchanged or through an explicitly documented transformation.
6. The graph resumes and reaches the expected next state.
7. Invalid or stale resume data is rejected safely.
8. A repeated submission does not accidentally duplicate an external side effect.

## Change report

State whether the interrupt payload, resume call, state schema, or UI contract changed. If unchanged, explicitly say that the existing resume contract was preserved.

## References

- https://docs.langchain.com/oss/javascript/langgraph/interrupts
- https://docs.langchain.com/oss/javascript/langgraph/streaming
- https://docs.langchain.com/oss/javascript/langgraph/persistence
