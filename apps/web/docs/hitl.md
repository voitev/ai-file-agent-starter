# HITL and Tool Approvals

Human-in-the-loop (HITL) approvals are implemented by LangGraph interrupts around tool
calls. The UI renders an approval card and resumes the graph with the user's decision.

## Interrupt payload

When the graph pauses for approval, the interrupt value contains:

```json
{
  "actionRequests": [
    {
      "name": "propose_mood",
      "args": {
        "mood": "happy",
        "reason": "The text describes friends and sunshine."
      },
      "description": "Confirm the detected mood before the drawing is created."
    }
  ],
  "reviewConfigs": [
    {
      "actionName": "propose_mood",
      "allowedDecisions": ["approve", "edit", "reject"]
    }
  ]
}
```

The fields are camelCase. `ChatInterface` builds maps by tool name (`actionRequests`)
and action name (`reviewConfigs`). `ToolApprovalInterrupt` renders the card for the
matching tool call.

## Resuming

Resume an interrupt only with:

```ts
stream.submit(null, { command: { resume: value } });
```

The UI calls this through `resumeInterrupt()` in `src/app/hooks/useChat.ts`.

## Decisions

### Approve

```ts
{
  decisions: [{ type: "approve" }];
}
```

The tool runs with the original arguments.

### Reject

```ts
{
  decisions: [{ type: "reject", message: "No, it feels sad." }];
}
```

The tool does not run. The model receives the rejection message as a tool result and
continues the conversation.

### Edit

```ts
{
  decisions: [
    {
      type: "edit",
      editedAction: {
        name: "propose_mood",
        args: {
          mood: "peaceful",
          reason: "The text is calm and reflective.",
        },
      },
    },
  ];
}
```

Use camelCase `editedAction`, not `edited_action`. With the installed LangChain SDK,
snake_case is not accepted. This was a real bug; do not revert it without checking the
installed version.

## UI behavior

- The approval card shows the tool name, arguments, and an optional description.
- **Approve** submits an approve decision.
- **Edit** opens an editable JSON form for the tool arguments and submits an edit
  decision.
- **Reject** asks for an optional message and submits a reject decision.
- The card is disabled while the stream is loading.

## Limitations

- Action requests are matched to tool calls by **tool name**, not `tool_call_id`.
  Duplicate same-name tool calls in one interrupt are ambiguous.
- The current UI does not expose the `respond` decision, even if the backend allows it.
- Approval cards are shown only for the last message in a thread.

## Demo scenario

The bundled demo agent gates `propose_mood`:

1. The model calls `propose_mood({ mood, reason })`.
2. The graph interrupts and the UI shows the approval card.
3. **Approve** runs the tool and the model draws the ASCII art for the proposed mood.
4. **Edit** runs the tool with the edited mood; the drawing follows the edited value.
5. **Reject** skips the tool and the model asks for clarification instead of drawing.

See `examples/demo-agent/README.md` for the manual checklist.

## Related docs

- [Architecture](architecture.md)
- [Backend contract](backend-contract.md)
